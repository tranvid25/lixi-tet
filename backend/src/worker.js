// Worker: CORS + tạo mã phòng. Mỗi phòng có một Durable Object: xử lý tuần tự, lưu vào D1, phát WebSocket.
import { DurableObject } from 'cloudflare:workers';
import { Buffer } from 'node:buffer';
import { randomInt } from 'node:crypto';
import * as game from './game.js';

const { ApiError, fail } = game;

const MAX_BODY = 1_500_000;
const ROOM_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } });

function errorResponse(err) {
  if (err instanceof ApiError) return json({ error: { code: err.code, message: err.message } }, err.status);
  console.error(err?.stack ?? err);
  return json({ error: { code: 'INTERNAL', message: 'Máy chủ gặp lỗi, thử lại nhé.' } }, 500);
}

const notFound = () => fail(404, 'NOT_FOUND', 'Đường dẫn không tồn tại.');

async function readBody(request) {
  if (request.method === 'GET') return {};
  const tooLarge = () => fail(413, 'TOO_LARGE', 'Dữ liệu gửi lên quá lớn.');
  if (Number(request.headers.get('Content-Length')) > MAX_BODY) tooLarge();
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) tooLarge();
  if (!raw.byteLength) return {};
  let body;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    fail(400, 'VALIDATION', 'JSON không hợp lệ.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'VALIDATION', 'Body phải là object.');
  return body;
}

// [method, đường dẫn sau /rooms/{code}, hàm luật chơi, chỉ chủ phòng]
const ACTIONS = [
  ['POST', /^\/fortune$/, game.drawFortune],
  ['POST', /^\/reveal$/, game.reveal, true],
  ['POST', /^\/vote\/open$/, game.openVote, true],
  ['PUT', /^\/vote$/, game.submitVote],
  ['POST', /^\/vote\/close$/, game.closeVote, true],
  ['PUT', /^\/lixi\/mode$/, game.setLixiMode, true],
  ['PUT', /^\/lixi\/money\/payment$/, game.setPayment, true],
  ['PUT', /^\/lixi\/money\/contributions\/(?<id>[\w-]+)$/, game.setContribution, true],
  ['POST', /^\/lixi\/money\/bags$/, game.createBags, true],
  ['DELETE', /^\/lixi\/money\/bags$/, game.deleteBags, true],
  ['POST', /^\/lixi\/money\/bags\/open-remaining$/, game.openRemaining, true],
  ['POST', /^\/lixi\/money\/bags\/(?<id>[\w-]+)\/open$/, game.openBag],
  ['POST', /^\/lixi\/fun\/bag$/, game.openFunBag],
  ['POST', /^\/lixi\/fun\/pass$/, game.passDare],
  ['POST', /^\/finish$/, game.finish, true],
];

export class RoomDO extends DurableObject {
  queue = Promise.resolve();
  // Bản sao dòng D1 của phòng. Chỉ Durable Object này ghi dòng đó, nên đọc một lần rồi dùng lại.
  // Giữ chuỗi chứ không giữ object: hành động lỗi giữa chừng không làm bẩn bản sao.
  row = null;

  // Gọi D1 không khoá input của Durable Object, nên phải tự xếp hàng các thao tác.
  locked(task) {
    const run = this.queue.then(task);
    this.queue = run.catch(() => {});
    return run;
  }

  async load(code) {
    this.row ??= await this.env.DB.prepare('SELECT data, qr, createdAt FROM rooms WHERE code = ?').bind(code).first();
    if (!this.row || this.row.createdAt <= Date.now() - ROOM_TTL_MS) {
      fail(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng hoặc phòng đã bị xoá.');
    }
    const room = JSON.parse(this.row.data);
    const payment = room.lixi?.money?.payment;
    if (payment) {
      payment.qrImage = this.row.qr;
      if (this.row.qr) payment.qrId ??= game.qrIdOf(this.row.qr); // phòng lưu trước khi có qrId
    }
    return room;
  }

  // Ảnh QR để riêng một cột cho JSON của phòng luôn nhỏ.
  serialize(room) {
    let qr = null;
    const data = JSON.stringify(room, (key, value) => {
      if (key !== 'qrImage') return value;
      qr = value;
      return null;
    });
    return [data, qr];
  }

  // Thẻ <img> không gửi được token, nên quyền xem nằm ở mã khó đoán trong đường dẫn.
  qrResponse(room, id) {
    const payment = room.lixi?.money?.payment;
    if (!payment?.qrImage || payment.qrId !== id) notFound();
    const [, type, base64] = /^data:(image\/\w+);base64,(.+)$/.exec(payment.qrImage);
    return new Response(Buffer.from(base64, 'base64'), {
      headers: {
        ...CORS,
        'Content-Type': type,
        'Cache-Control': 'private, max-age=604800, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  async create(code, body) {
    const { room, host } = game.newRoom(code, body);
    const [data, qr] = this.serialize(room);
    const createdAt = Date.now();
    const result = await this.env.DB.prepare(
      'INSERT OR IGNORE INTO rooms (code, data, qr, createdAt) VALUES (?, ?, ?, ?)',
    )
      .bind(code, data, qr, createdAt)
      .run();
    if (!result.meta.changes) return new Response(null, { status: 409 });
    this.row = { data, qr, createdAt };
    return json({ token: host.token, room: game.view(room, host) }, 201);
  }

  async save(room) {
    room.version += 1;
    const [data, qr] = this.serialize(room);
    // ảnh QR tới hơn 1 MB, chỉ ghi lại khi nó đổi
    const statement =
      qr === this.row.qr
        ? this.env.DB.prepare('UPDATE rooms SET data = ? WHERE code = ?').bind(data, room.code)
        : this.env.DB.prepare('UPDATE rooms SET data = ?, qr = ? WHERE code = ?').bind(data, qr, room.code);
    await statement.run();
    this.row = { ...this.row, data, qr };
    const message = JSON.stringify({ version: room.version });
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(message);
      } catch {
        // socket đang đóng
      }
    }
  }

  async fetch(request) {
    try {
      const { pathname } = new URL(request.url);
      const body = await readBody(request); // đọc trước khi xếp hàng để mạng chậm không chặn cả phòng
      return await this.locked(() => this.handle(request, pathname, body));
    } catch (err) {
      return errorResponse(err);
    }
  }

  async handle(request, pathname, body) {
    const { method } = request;
    const create = pathname.match(/^\/create\/([A-Z0-9]{6})$/); // chỉ Worker gọi được
    if (create) return this.create(create[1], body);

    const [, rawCode, path = ''] = pathname.match(/^\/api\/rooms\/([^/]+)(\/.*)?$/);
    const room = await this.load(rawCode.toUpperCase());

    if (method === 'GET' && path === '/ws') {
      if (request.headers.get('Upgrade') !== 'websocket') fail(400, 'VALIDATION', 'Cần kết nối WebSocket.');
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
      server.send(JSON.stringify({ version: room.version }));
      return new Response(null, { status: 101, webSocket: client });
    }
    if (method === 'GET' && path === '/preview') return json(game.preview(room));
    const qr = method === 'GET' && path.match(/^\/qr\/([\w-]+)$/);
    if (qr) return this.qrResponse(room, qr[1]);
    if (method === 'POST' && path === '/players') {
      const player = game.join(room, body);
      await this.save(room);
      return json({ token: player.token, room: game.view(room, player) }, 201);
    }

    const action = ACTIONS.find(([m, pattern]) => m === method && pattern.test(path));
    const isRead = method === 'GET' && (path === '' || path === '/summary');
    if (!action && !isRead) notFound();

    const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
    const player =
      room.players.find((p) => p.token === token) ?? fail(401, 'UNAUTHORIZED', 'Bạn chưa vào phòng này.');

    if (isRead) return json(path ? game.summary(room) : game.view(room, player));

    const [, pattern, run, hostOnly] = action;
    if (hostOnly && !player.isHost) fail(403, 'HOST_ONLY', 'Chỉ chủ phòng mới làm được việc này.');
    if (run(room, player, body, path.match(pattern).groups ?? {}) !== false) await this.save(room);
    return json(game.view(room, player));
  }

  webSocketMessage() {}

  webSocketClose(socket) {
    try {
      socket.close();
    } catch {
      // đã đóng
    }
  }
}

const roomStub = (env, code) => env.ROOMS.get(env.ROOMS.idFromName(code));

async function createRoom(request, env) {
  const body = JSON.stringify(await readBody(request));
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    const response = await roomStub(env, code).fetch(`https://room/create/${code}`, { method: 'POST', body });
    if (response.status !== 409) return response;
  }
  throw new Error('Không tạo được mã phòng');
}

export default {
  async fetch(request, env) {
    try {
      const { pathname } = new URL(request.url);
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (request.method === 'GET' && pathname === '/api/health') return json({ ok: true });
      if (request.method === 'POST' && pathname === '/api/rooms') return await createRoom(request, env);
      const room = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{6})(\/.*)?$/);
      if (room) return await roomStub(env, room[1].toUpperCase()).fetch(request);
      if (pathname.startsWith('/api/rooms/')) fail(404, 'ROOM_NOT_FOUND', 'Mã phòng không đúng.');
      return notFound();
    } catch (err) {
      return errorResponse(err);
    }
  },

  // Cron: xoá phòng quá 7 ngày (có chứa số tài khoản).
  async scheduled(_event, env) {
    await env.DB.prepare('DELETE FROM rooms WHERE createdAt <= ?')
      .bind(Date.now() - ROOM_TTL_MS)
      .run();
  },
};
