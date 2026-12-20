// Chạy toàn bộ luồng chơi trên Worker + D1 + Durable Object thật (chạy cục bộ).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { unstable_dev } from 'wrangler';
import { splitMoney } from '../src/game.js';
import { ADULT_ONLY } from '../src/content.js';
import { fromBirthDate, julianDay, readFortune, tetDay } from '../src/tuoi.js';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const state = mkdtempSync(join(tmpdir(), 'xinxam-test-'));
const d1 = (...args) =>
  execFileSync(
    process.execPath,
    ['node_modules/wrangler/bin/wrangler.js', 'd1', ...args, '--local', '--persist-to', state],
    { stdio: 'pipe' },
  );

let worker;
let base;

before(async () => {
  d1('migrations', 'apply', 'lixi-tet');
  d1('execute', 'lixi-tet', '--command', "INSERT INTO rooms VALUES ('OLD222', '{}', NULL, 1)");
  worker = await unstable_dev('src/worker.js', {
    config: 'wrangler.jsonc',
    persistTo: state,
    port: 0,
    experimental: { disableExperimentalWarning: true },
  });
  base = `127.0.0.1:${worker.port}`;
});

after(async () => {
  await worker?.stop();
  try {
    rmSync(state, { recursive: true, force: true, maxRetries: 5 });
  } catch {
    // Windows có thể còn giữ file; thư mục tạm
  }
});

async function call(method, path, { token, body, raw } = {}) {
  const res = await fetch(`http://${base}/api${path}`, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: raw ?? (body && JSON.stringify(body)),
  });
  return { status: res.status, data: res.status === 204 ? null : await res.json() };
}

async function ok(method, path, options) {
  const { status, data } = await call(method, path, options);
  assert.ok(status < 300, `${method} ${path} -> ${status} ${JSON.stringify(data)}`);
  return data;
}

async function rejects(status, code, method, path, options) {
  const res = await call(method, path, options);
  assert.equal(`${res.status} ${res.data.error?.code}`, `${status} ${code}`, `${method} ${path}`);
}

async function makeRoom(guests) {
  const host = await ok('POST', '/rooms', { body: { roomName: 'Nhà ngoại', playerName: 'Mẹ', birthDate: '1975-03-14' } });
  const code = host.room.code;
  const people = [{ token: host.token, id: host.room.me.playerId }];
  for (const name of guests) {
    const joined = await ok('POST', `/rooms/${code}/players`, { body: { playerName: name, birthDate: '1999-05-05' } });
    people.push({ token: joined.token, id: joined.room.me.playerId });
  }
  return { code, url: `/rooms/${code}`, people };
}

function socketVersions(code) {
  const socket = new WebSocket(`ws://${base}/api/rooms/${code}/ws`);
  const versions = [];
  socket.onmessage = (event) => versions.push(JSON.parse(event.data).version);
  const until = async (version) => {
    for (let i = 0; i < 100; i++) {
      if (versions.at(-1) >= version) return;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.fail(`WebSocket không nhận version ${version}: ${versions}`);
  };
  return { socket, until };
}

test('chia tiền: đúng tổng, chẵn nghìn, không bao nào dưới 1.000', () => {
  for (const [total, count] of [[1000, 1], [30000, 30], [500000, 7], [100_000_000, 150]]) {
    for (let i = 0; i < 50; i++) {
      const bags = splitMoney(total, count);
      assert.equal(bags.length, count);
      assert.equal(bags.reduce((a, b) => a + b, 0), total);
      assert.ok(bags.every((b) => b >= 1000 && b % 1000 === 0));
    }
  }
});

test('âm lịch Việt Nam: ngày Tết, con giáp theo ngày sinh, luận tuổi', () => {
  const tet = [
    '1900-01-31', '1950-02-17', '1968-01-29', '1969-02-16', '1975-02-11', '1985-01-21', '1990-01-27',
    '2000-02-05', '2007-02-17', '2020-01-25', '2023-01-22', '2024-02-10', '2025-01-29', '2026-02-17', '2027-02-06',
  ];
  for (const date of tet) {
    const [y, m, d] = date.split('-').map(Number);
    assert.equal(tetDay(y), julianDay(y, m, d), `Tết ${y}`);
  }
  const lunar = (date) => [fromBirthDate(date).lunarYear, fromBirthDate(date).avatar];
  assert.deepEqual(lunar('1985-01-20'), [1984, 'ty']);
  assert.deepEqual(lunar('1985-01-21'), [1985, 'suu']);
  for (const bad of ['1999-02-30', '1899-05-05', '2999-01-01', '5/5/1999', undefined]) {
    assert.equal(fromBirthDate(bad), null, `${bad}`);
  }
  const base = { stats: { money: 5, love: 1, health: 3 } };
  // thần số học: 2+0+0+8+1+9+9+7 = 36 -> 9; năm cá nhân 20 + 08 + 2027 -> 21 -> 3
  const born = fromBirthDate('1997-08-20');
  assert.deepEqual([born.lifePath, born.personalYear], [9, 3]);
  assert.equal(fromBirthDate('2000-09-09').lifePath, 2); // 20 -> 2
  assert.equal(fromBirthDate('1990-01-09').lifePath, 11); // 29 -> 11, giữ số 11

  const suu = readFortune(base, born); // Đinh Sửu, mệnh Thủy
  assert.deepEqual([suu.yearReading.canChi, suu.yearReading.menh, suu.yearReading.relation], ['Đinh Sửu', 'Giản Hạ Thủy', 'lục xung']);
  assert.deepEqual(suu.stats, { money: 5, love: 1, health: 2 });
  assert.equal(suu.rank, 'Trung cát');
  assert.deepEqual(suu.reading.lucky, {
    colors: ['đen', 'trắng'], numbers: [1, 6], friends: ['Tỵ', 'Dậu', 'Tý'], goodMonths: [4, 8, 11], carefulMonth: 6,
  });
  const titles = (date) => readFortune(base, fromBirthDate(date)).reading.sections.map((x) => x.title).join();
  assert.equal(titles('1997-08-20'), 'Tính cách,Tình duyên,Tài lộc,Công việc,Sức khỏe');
  assert.equal(titles('2015-08-02'), 'Tính cách,Bạn bè,Heo đất,Học hành,Sức khỏe');
  assert.equal(titles('1960-03-14'), 'Tính cách,Tình cảm,Tài lộc,Gia đạo,Sức khỏe');
  // mọi tổ hợp đều có đủ chữ
  for (let day = Date.UTC(1940, 0, 1); day < Date.UTC(2026, 0, 1); day += 86_400_000 * 97) {
    const date = new Date(day).toISOString().slice(0, 10);
    assert.ok(readFortune(base, fromBirthDate(date)).reading.sections.every((x) => x.text), date);
  }
});

test('health, CORS, lỗi đầu vào', async () => {
  assert.deepEqual(await ok('GET', '/health'), { ok: true });
  const preflight = await fetch(`http://${base}/api/rooms`, { method: 'OPTIONS' });
  assert.equal(preflight.headers.get('access-control-allow-origin'), '*');
  await rejects(400, 'VALIDATION', 'POST', '/rooms', { raw: '{hỏng' });
  await rejects(400, 'VALIDATION', 'POST', '/rooms', { raw: 'null' });
  await rejects(400, 'VALIDATION', 'POST', '/rooms', { body: { roomName: ' ', playerName: 'A', birthDate: '1999-05-05' } });
  await rejects(400, 'VALIDATION', 'POST', '/rooms', { body: { roomName: 'A', playerName: 'A', avatar: 'ty' } });
  await rejects(413, 'TOO_LARGE', 'POST', '/rooms', { raw: 'x'.repeat(1_600_000) });
  await rejects(404, 'ROOM_NOT_FOUND', 'GET', '/rooms/ZZZZZZ/preview');
  await rejects(404, 'ROOM_NOT_FOUND', 'GET', '/rooms/abc/preview');
});

test('toàn luồng: vào phòng, rút, lật, bình chọn, lì xì chủ xị, thiệp', async () => {
  const { code, url, people } = await makeRoom(['Bé Na', 'Anh Hai']);
  const [host, na, hai] = people;
  const live = socketVersions(code);
  await live.until(3);

  await rejects(409, 'NAME_TAKEN', 'POST', `${url}/players`, { body: { playerName: ' bé na ', birthDate: '1999-05-05' } });
  await rejects(401, 'UNAUTHORIZED', 'GET', url, { token: 'sai' });
  await rejects(403, 'HOST_ONLY', 'POST', `${url}/reveal`, { token: na.token });
  const preview = await ok('GET', `/rooms/${code.toLowerCase()}/preview`);
  assert.equal(preview.playerCount, 3);

  // rút quẻ: quẻ niêm phong (kể cả với người rút) cho tới khi lật; rút lại không đổi gì
  const first = await ok('POST', `${url}/fortune`, { token: na.token });
  const again = await ok('POST', `${url}/fortune`, { token: na.token });
  assert.equal(first.me.fortune, null);
  assert.equal(first.players[1].hasDrawn, true);
  assert.equal(again.me.fortune, null);
  assert.equal(again.version, first.version);
  await live.until(first.version);
  const seenByHost = await ok('GET', url, { token: host.token });
  assert.equal(seenByHost.players[1].hasDrawn, true);
  assert.equal(seenByHost.players[1].fortune, null);

  await rejects(409, 'NOT_ALL_DRAWN', 'POST', `${url}/reveal`, { token: host.token });
  await ok('POST', `${url}/fortune`, { token: host.token });
  await ok('POST', `${url}/fortune`, { token: hai.token });
  const revealed = await ok('POST', `${url}/reveal`, { token: host.token });
  assert.equal(revealed.reveal.order.length, 3);
  assert.equal(new Set(revealed.players.map((p) => p.fortune.id)).size, 3);
  const mine = await ok('GET', url, { token: na.token });
  assert.ok(mine.me.fortune);
  assert.deepEqual(mine.me.fortune, revealed.players[1].fortune);

  // bình chọn ẩn danh
  const voting = await ok('POST', `${url}/vote/open`, { token: host.token });
  assert.equal(voting.vote.questions.length, 5);
  const votes = Object.fromEntries(voting.vote.questions.map((q) => [q.id, na.id]));
  await rejects(400, 'VALIDATION', 'PUT', `${url}/vote`, { token: na.token, body: { votes: { x: na.id } } });
  await ok('PUT', `${url}/vote`, { token: na.token, body: { votes } });
  const afterVote = await ok('PUT', `${url}/vote`, { token: hai.token, body: { votes } });
  assert.equal(afterVote.vote.votedCount, 2);
  assert.equal(afterVote.vote.results, null);
  const closed = await ok('POST', `${url}/vote/close`, { token: host.token });
  assert.deepEqual(closed.vote.results[0].winnerIds, [na.id]);
  assert.deepEqual(closed.me.votes, {});

  // lì xì chủ xị
  await ok('PUT', `${url}/lixi/mode`, { token: host.token, body: { mode: 'money' } });
  const qrImage = `data:image/png;base64,${'A'.repeat(400_000)}`;
  await rejects(400, 'VALIDATION', 'PUT', `${url}/lixi/money/payment`, {
    token: host.token,
    body: { qrImage: 'data:image/svg+xml;base64,AAAA' },
  });
  const saved = await ok('PUT', `${url}/lixi/money/payment`, { token: host.token, body: { qrImage } });
  const { qrPath } = saved.lixi.money.payment;
  assert.match(qrPath, new RegExp(`^/rooms/${code}/qr/[\\w-]{22}$`));
  assert.ok(JSON.stringify(saved).length < 10_000, 'trạng thái phòng không được mang theo ảnh');

  // ảnh tải riêng, trình duyệt được phép nhớ
  const image = await fetch(`http://${base}/api${qrPath}`);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.match(image.headers.get('cache-control'), /immutable/);
  assert.equal((await image.arrayBuffer()).byteLength, 300_000);
  await rejects(404, 'NOT_FOUND', 'GET', `/rooms/${code}/qr/${'a'.repeat(22)}`);

  // sửa thông tin mà không gửi ảnh thì giữ ảnh; gửi null thì gỡ
  const payment = `${url}/lixi/money/payment`;
  const kept = await ok('PUT', payment, { token: host.token, body: { accountNumber: '123' } });
  assert.equal(kept.lixi.money.payment.qrPath, qrPath);
  const removed = await ok('PUT', payment, { token: host.token, body: { accountNumber: '123', qrImage: null } });
  assert.equal(removed.lixi.money.payment.qrPath, null);
  await rejects(404, 'NOT_FOUND', 'GET', qrPath);
  await ok('PUT', payment, { token: host.token, body: { qrImage } });
  const contribution = `${url}/lixi/money/contributions/${host.id}`;
  await rejects(400, 'VALIDATION', 'PUT', contribution, { token: host.token, body: { amount: 1500 } });
  await ok('PUT', contribution, { token: host.token, body: { amount: 500_000 } });

  // lần lưu sau không ghi lại cột qr, nên kiểm tra ảnh vẫn còn trong D1
  const stored = d1('execute', 'lixi-tet', '--json', '--command', `SELECT length(qr) AS n FROM rooms WHERE code = '${code}'`);
  assert.match(String(stored), new RegExp(`"n": *${qrImage.length}\\b`));

  const seenByNa = await ok('GET', url, { token: na.token });
  assert.equal(seenByNa.lixi.money.payment.qrPath, qrPath);
  assert.equal(seenByNa.lixi.money.payment.qrImage, undefined);
  assert.equal(seenByNa.lixi.money.total, 500_000);
  assert.equal(seenByNa.lixi.money.contributions, undefined);

  const bags = `${url}/lixi/money/bags`;
  await rejects(409, 'CONTRIBUTOR_CANNOT_RECEIVE', 'POST', bags, {
    token: host.token,
    body: { recipientIds: [host.id] },
  });
  const split = { recipientIds: [na.id, hai.id], bagsPerPerson: 2 };
  await ok('POST', bags, { token: host.token, body: split });
  await ok('DELETE', bags, { token: host.token });
  const dealt = await ok('POST', bags, { token: host.token, body: split });
  assert.equal(dealt.lixi.money.bags.length, 4);
  assert.ok(dealt.lixi.money.bags.every((b) => b.amount === null));
  await rejects(409, 'BAGS_LOCKED', 'PUT', contribution, { token: host.token, body: { amount: 0 } });
  await rejects(403, 'NOT_RECIPIENT', 'POST', `${bags}/b1/open`, { token: host.token });

  // hai người bốc cùng một bao cùng lúc: chỉ một người được
  const race = await Promise.all([na, hai].map((p) => call('POST', `${bags}/b1/open`, { token: p.token })));
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);

  await rejects(409, 'LIXI_STARTED', 'DELETE', bags, { token: host.token });
  await rejects(409, 'BAGS_UNOPENED', 'POST', `${url}/finish`, { token: host.token });
  await rejects(409, 'WRONG_PHASE', 'GET', `${url}/summary`, { token: na.token });
  const done = await ok('POST', `${bags}/open-remaining`, { token: host.token });
  const { payouts, bags: opened } = done.lixi.money;
  assert.equal(payouts.reduce((a, p) => a + p.amount, 0), 500_000);
  assert.deepEqual([na.id, hai.id].map((id) => opened.filter((b) => b.openedBy === id).length), [2, 2]);

  const finished = await ok('POST', `${url}/finish`, { token: host.token });
  await live.until(finished.version);
  live.socket.close();

  const card = await ok('GET', `${url}/summary`, { token: na.token });
  assert.equal(card.players[1].titles.length, 5);
  assert.equal(card.topBag.amount, Math.max(...opened.map((b) => b.amount)));
  assert.match(card.shareText, /Bé Na/);
  await rejects(409, 'WRONG_PHASE', 'POST', `${url}/players`, { body: { playerName: 'Trễ', birthDate: '1999-05-05' } });
});

test('ngày sinh quyết định con giáp và luận tuổi', async () => {
  const room = { roomName: 'Tuổi', playerName: 'Ba', birthDate: '1985-01-21', avatar: 'thin' };
  const host = await ok('POST', '/rooms', { body: room });
  assert.equal(host.room.players[0].avatar, 'suu');
  const url = `/rooms/${host.room.code}`;
  await rejects(400, 'VALIDATION', 'POST', `${url}/players`, { body: { playerName: 'Sai', birthDate: '1999-13-01' } });
  await ok('POST', `${url}/fortune`, { token: host.token });
  const drawn = await ok('POST', `${url}/reveal`, { token: host.token });
  assert.equal(drawn.me.fortune.yearReading.canChi, 'Ất Sửu');
  assert.match(drawn.me.fortune.poem, /\n/);
  assert.equal(drawn.me.fortune.reading.sections.length, 5);
  assert.doesNotMatch(JSON.stringify(drawn), /lunarYear|1985-01-21/);

  // trẻ con không bị phát quẻ chuyện sếp, cưới hỏi
  const kids = [];
  for (let i = 0; i < 12; i++) {
    const kid = await ok('POST', `${url}/players`, { body: { playerName: `Bé ${i}`, birthDate: '2018-06-01' } });
    kids.push((await ok('POST', `${url}/fortune`, { token: kid.token })).me.fortune.id);
  }
  assert.ok(kids.every((id) => !ADULT_ONLY.has(id)), `${kids}`);
});

test('lì xì vui: bốc một lần, đẩy thử thách', async () => {
  // đủ người để gần như chắc chắn có ít nhất một bao "pass"
  const { url, people } = await makeRoom(Array.from({ length: 29 }, (_, i) => `Khách ${i}`));
  const [host, other] = people;
  await rejects(409, 'ROOM_FULL', 'POST', `${url}/players`, { body: { playerName: 'Dư', birthDate: '1999-05-05' } });
  await ok('POST', `${url}/reveal`, { token: host.token, body: { force: true } });
  await ok('PUT', `${url}/lixi/mode`, { token: host.token, body: { mode: 'fun' } });

  // bốc đồng thời: không được mất lượt của ai
  await Promise.all(people.map((p) => ok('POST', `${url}/lixi/fun/bag`, { token: p.token })));
  let room = await ok('GET', url, { token: host.token });
  assert.equal(room.lixi.fun.opened.length, 30);
  await ok('POST', `${url}/lixi/fun/bag`, { token: other.token });
  await rejects(409, 'LIXI_STARTED', 'PUT', `${url}/lixi/mode`, { token: host.token, body: { mode: 'money' } });

  const passer = room.lixi.fun.opened.find((e) => e.bag.type === 'pass');
  assert.ok(passer, 'không ai bốc được pass');
  const from = people.find((p) => p.id === passer.playerId);
  const to = people.find((p) => p.id !== passer.playerId);
  const pass = `${url}/lixi/fun/pass`;
  await rejects(400, 'VALIDATION', 'POST', pass, { token: from.token, body: { toPlayerId: from.id } });
  room = await ok('POST', pass, { token: from.token, body: { toPlayerId: to.id } });
  assert.equal(room.lixi.fun.opened.at(-1).bag.fromPlayerId, from.id);
  assert.equal(room.me.funBag.passedTo, to.id);
  await rejects(409, 'NO_PASS', 'POST', pass, { token: from.token, body: { toPlayerId: to.id } });

  await ok('POST', `${url}/finish`, { token: host.token });
  assert.equal((await ok('GET', `${url}/summary`, { token: host.token })).topBag, null);
});

test('cron xoá phòng quá hạn', async () => {
  const count = () => d1('execute', 'lixi-tet', '--json', '--command', "SELECT code FROM rooms WHERE code = 'OLD222'");
  assert.match(String(count()), /OLD222/);
  assert.equal((await fetch(`http://${base}/cdn-cgi/handler/scheduled`)).status, 200);
  assert.doesNotMatch(String(count()), /"code": *"OLD222"/);
});
