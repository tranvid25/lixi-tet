// Luật chơi. Mỗi hàm sửa object `room` tại chỗ; trả false nếu không có gì thay đổi.
import { Buffer } from 'node:buffer';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { FORTUNES, QUESTIONS, WISHES, DARES, ADULT_ONLY } from './content.js';
import { ageIn2027, fromBirthDate, readFortune } from './tuoi.js';

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const fail = (status, code, message) => {
  throw new ApiError(status, code, message);
};
const invalid = (message) => fail(400, 'VALIDATION', message);
const wrongPhase = (message) => fail(409, 'WRONG_PHASE', message);

const MAX_PLAYERS = 30;
const MAX_QR_BYTES = 1024 * 1024;

// Mã trong đường dẫn ảnh QR: đổi khi ảnh đổi, chỉ người trong phòng biết.
export const qrIdOf = (image) => createHash('sha256').update(image).digest('base64url').slice(0, 22);
const pick = (list) => list[randomInt(list.length)];
const sum = (list) => list.reduce((a, b) => a + b, 0);

function text(value, label, max, min = 1) {
  if (typeof value !== 'string') invalid(`${label} không hợp lệ.`);
  const clean = value.normalize('NFC').trim();
  if (clean.length < min || clean.length > max) invalid(`${label} phải từ ${min} đến ${max} ký tự.`);
  return clean;
}

function newPlayer(body, isHost = false) {
  const name = text(body.playerName, 'Tên của bạn', 24);
  const born = fromBirthDate(body.birthDate) ?? invalid('Ngày sinh không hợp lệ.');
  return {
    id: `p_${randomBytes(4).toString('hex')}`,
    token: randomBytes(24).toString('base64url'),
    name,
    avatar: born.avatar,
    born,
    isHost,
    fortune: null,
    votes: {},
    funBag: null,
  };
}

export function newRoom(code, body) {
  const name = text(body.roomName, 'Tên phòng', 60);
  const host = newPlayer(body, true);
  const room = { code, name, phase: 'lobby', version: 1, players: [host], reveal: null, vote: null, lixi: null };
  return { room, host };
}

export function join(room, body) {
  if (room.phase === 'finished') wrongPhase('Phòng này đã kết thúc rồi.');
  if (room.players.length >= MAX_PLAYERS) fail(409, 'ROOM_FULL', `Phòng đã đủ ${MAX_PLAYERS} người.`);
  const player = newPlayer(body);
  const key = player.name.toLocaleLowerCase('vi');
  if (room.players.some((p) => p.name.toLocaleLowerCase('vi') === key)) {
    fail(409, 'NAME_TAKEN', 'Tên này có người dùng rồi, bạn chọn tên khác nhé.');
  }
  room.players.push(player);
  return player;
}

export function preview(room) {
  return {
    code: room.code,
    name: room.name,
    playerCount: room.players.length,
    takenAvatars: [...new Set(room.players.map((p) => p.avatar))],
    joinable: room.phase !== 'finished' && room.players.length < MAX_PLAYERS,
  };
}

function requirePlayer(room, id) {
  return room.players.find((p) => p.id === id) ?? fail(404, 'PLAYER_NOT_FOUND', 'Không tìm thấy người chơi này.');
}

// ---------- Quẻ ----------

export function drawFortune(room, player) {
  if (player.fortune) return false;
  if (room.phase === 'finished') wrongPhase('Phòng đã kết thúc, không rút quẻ được nữa.');
  const used = new Set(room.players.map((p) => p.fortune?.id));
  const unused = FORTUNES.filter((f) => !used.has(f.id)); // số quẻ > MAX_PLAYERS
  // Phòng tạo trước bản 0.4 không có `born`: phát quẻ không kèm lời bói.
  const { born } = player;
  const suitable = born && ageIn2027(born) < 16 ? unused.filter((f) => !ADULT_ONLY.has(f.id)) : unused;
  const fortune = pick(suitable.length ? suitable : unused);
  player.fortune = born ? readFortune(fortune, born) : fortune;
  if (room.reveal && !room.reveal.order.includes(player.id)) room.reveal.order.push(player.id);
}

export function reveal(room, _host, body) {
  if (room.phase !== 'lobby') wrongPhase('Quẻ đã lật rồi.');
  const waiting = room.players.filter((p) => !p.fortune).length;
  if (waiting && body.force !== true) fail(409, 'NOT_ALL_DRAWN', `Còn ${waiting} người chưa rút quẻ.`);
  room.phase = 'revealed';
  room.reveal = { revealedAt: new Date().toISOString(), order: room.players.map((p) => p.id) };
}

// ---------- Bình chọn ----------

export function openVote(room) {
  if (room.phase !== 'revealed') wrongPhase('Chỉ mở bình chọn sau khi lật quẻ.');
  const pool = [...QUESTIONS];
  const questions = Array.from({ length: 5 }, () => pool.splice(randomInt(pool.length), 1)[0]);
  room.phase = 'voting';
  room.vote = { questions, results: null };
}

export function submitVote(room, player, body) {
  if (room.phase !== 'voting') wrongPhase('Bình chọn chưa mở hoặc đã khoá.');
  const { votes } = body;
  if (!votes || typeof votes !== 'object' || Array.isArray(votes)) invalid('Phiếu bầu không hợp lệ.');
  const questionIds = new Set(room.vote.questions.map((q) => q.id));
  const playerIds = new Set(room.players.map((p) => p.id));
  const entries = Object.entries(votes);
  if (!entries.every(([q, p]) => questionIds.has(q) && playerIds.has(p))) invalid('Phiếu bầu không hợp lệ.');
  player.votes = Object.fromEntries(entries);
}

export function closeVote(room) {
  if (room.phase !== 'voting') wrongPhase('Phòng chưa ở bước bình chọn.');
  room.vote.results = room.vote.questions.map(({ id }) => {
    const counts = new Map();
    for (const p of room.players) {
      if (p.votes[id]) counts.set(p.votes[id], (counts.get(p.votes[id]) ?? 0) + 1);
    }
    const tally = [...counts].map(([playerId, count]) => ({ playerId, count })).sort((a, b) => b.count - a.count);
    const winnerIds = tally.filter((t) => t.count === tally[0].count).map((t) => t.playerId);
    return { questionId: id, winnerIds, tally };
  });
  room.phase = 'voteResults';
}

// ---------- Lì xì ----------

export function setLixiMode(room, _host, body) {
  if (!['revealed', 'voteResults', 'lixi'].includes(room.phase)) wrongPhase('Chưa chọn kiểu lì xì được ở bước này.');
  const { mode } = body;
  if (!['money', 'fun', 'none'].includes(mode)) invalid('Kiểu lì xì không hợp lệ.');
  if (room.lixi?.money?.bags.length || room.lixi?.fun?.opened.length) {
    fail(409, 'LIXI_STARTED', 'Lì xì đã bắt đầu, không đổi kiểu được nữa.');
  }
  room.phase = 'lixi';
  if (room.lixi?.mode === mode) return; // giữ nguyên số tiền góp đã ghi
  room.lixi = {
    mode,
    money:
      mode === 'money'
        ? { payment: null, contributions: {}, recipientIds: [], bagsPerPerson: 1, bags: [] }
        : null,
    fun: mode === 'fun' ? { opened: [] } : null,
  };
}

function requireLixi(room, mode) {
  if (room.phase !== 'lixi' || room.lixi.mode !== mode) {
    wrongPhase(mode === 'money' ? 'Phòng chưa chọn lì xì chủ xị.' : 'Phòng chưa mở lì xì vui.');
  }
  return room.lixi[mode];
}

export function setPayment(room, _host, body) {
  const money = requireLixi(room, 'money');
  const payment = {
    bankName: text(body.bankName ?? '', 'Tên ngân hàng', 60, 0),
    accountNumber: text(body.accountNumber ?? '', 'Số tài khoản', 30, 0),
    accountName: text(body.accountName ?? '', 'Tên chủ tài khoản', 60, 0),
    // không gửi qrImage = giữ ảnh cũ, gửi null = gỡ ảnh
    qrImage: body.qrImage === undefined ? (money.payment?.qrImage ?? null) : body.qrImage || null,
  };
  if (payment.qrImage) {
    const match =
      typeof payment.qrImage === 'string' &&
      /^data:image\/(?:png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(payment.qrImage);
    if (!match) invalid('Ảnh QR phải là PNG, JPEG hoặc WebP.');
    if (Buffer.byteLength(match[1], 'base64') > MAX_QR_BYTES) invalid('Ảnh QR phải nhỏ hơn 1 MB.');
  } else if (!payment.accountNumber) {
    invalid('Cần nhập số tài khoản hoặc tải ảnh mã QR.');
  }
  payment.qrId = payment.qrImage ? qrIdOf(payment.qrImage) : null;
  money.payment = payment;
}

export function setContribution(room, _host, body, params) {
  const money = requireLixi(room, 'money');
  if (money.bags.length) fail(409, 'BAGS_LOCKED', 'Đã chia bao rồi, huỷ chia bao nếu muốn sửa quỹ.');
  const { id } = requirePlayer(room, params.id);
  const { amount } = body;
  if (!Number.isInteger(amount) || amount < 0 || amount > 100_000_000 || amount % 1000 !== 0) {
    invalid('Số tiền phải là bội số của 1.000đ, tối đa 100.000.000đ.');
  }
  if (amount) money.contributions[id] = amount;
  else delete money.contributions[id];
}

// Mỗi bao ít nhất 1.000đ; phần còn lại chia theo trọng số bình phương để có bao to, bao nhỏ.
export function splitMoney(total, count) {
  const spare = total / 1000 - count;
  const weights = Array.from({ length: count }, () => randomInt(1, 100) ** 2);
  const weightSum = sum(weights);
  const units = weights.map((w) => 1 + Math.floor((spare * w) / weightSum));
  for (let left = total / 1000 - sum(units); left > 0; left--) units[randomInt(count)]++;
  return units.map((u) => u * 1000);
}

export function createBags(room, _host, body) {
  const money = requireLixi(room, 'money');
  if (money.bags.length) fail(409, 'BAGS_LOCKED', 'Bao lì xì đã được chia rồi.');
  const { recipientIds, bagsPerPerson = 1 } = body;
  if (!Array.isArray(recipientIds) || !recipientIds.length) invalid('Chọn ít nhất 1 người nhận.');
  if (!Number.isInteger(bagsPerPerson) || bagsPerPerson < 1 || bagsPerPerson > 5) invalid('Mỗi người 1 đến 5 bao.');
  const recipients = [...new Set(recipientIds)];
  for (const id of recipients) {
    requirePlayer(room, id);
    if (money.contributions[id]) {
      fail(409, 'CONTRIBUTOR_CANNOT_RECEIVE', 'Người đã góp quỹ thì không được nhận bao.');
    }
  }
  const total = sum(Object.values(money.contributions));
  const count = recipients.length * bagsPerPerson;
  if (total < count * 1000) fail(409, 'FUND_TOO_SMALL', 'Quỹ chưa đủ để mỗi bao có ít nhất 1.000đ.');
  money.recipientIds = recipients;
  money.bagsPerPerson = bagsPerPerson;
  money.bags = splitMoney(total, count).map((amount, i) => ({ id: `b${i + 1}`, amount, openedBy: null }));
}

export function deleteBags(room) {
  const money = requireLixi(room, 'money');
  if (money.bags.some((b) => b.openedBy)) fail(409, 'LIXI_STARTED', 'Đã có người lật bao, không chia lại được.');
  money.bags = [];
  money.recipientIds = [];
}

const openedCount = (money, playerId) => money.bags.filter((b) => b.openedBy === playerId).length;

export function openBag(room, player, _body, params) {
  const money = requireLixi(room, 'money');
  if (!money.recipientIds.includes(player.id)) fail(403, 'NOT_RECIPIENT', 'Bạn không nằm trong danh sách nhận bao.');
  const bag = money.bags.find((b) => b.id === params.id) ?? fail(404, 'BAG_NOT_FOUND', 'Không tìm thấy bao lì xì.');
  if (bag.openedBy) fail(409, 'BAG_TAKEN', 'Bao này vừa có người nhanh tay bốc mất rồi!');
  if (openedCount(money, player.id) >= money.bagsPerPerson) fail(409, 'BAG_LIMIT', 'Bạn đã bốc đủ số bao rồi.');
  bag.openedBy = player.id;
}

export function openRemaining(room) {
  const money = requireLixi(room, 'money');
  if (!money.bags.length) wrongPhase('Chưa có bao nào để lật hộ.');
  const needs = money.recipientIds.flatMap((id) => Array(money.bagsPerPerson - openedCount(money, id)).fill(id));
  for (const bag of money.bags) bag.openedBy ??= needs.shift();
}

export function openFunBag(room, player) {
  const fun = requireLixi(room, 'fun');
  if (player.funBag) return false;
  const type = pick(['wish', 'wish', 'dare', 'dare', 'pass']);
  player.funBag = { type, text: pick(type === 'wish' ? WISHES : DARES), passedTo: null, fromPlayerId: null };
  fun.opened.push({ playerId: player.id, bag: { ...player.funBag } });
}

export function passDare(room, player, body) {
  const fun = requireLixi(room, 'fun');
  const bag = player.funBag;
  if (bag?.type !== 'pass' || bag.passedTo) fail(409, 'NO_PASS', 'Bạn không có quyền đẩy thử thách nào chưa dùng.');
  if (body.toPlayerId === player.id) invalid('Không đẩy cho chính mình được đâu.');
  const { id } = requirePlayer(room, body.toPlayerId);
  bag.passedTo = id;
  fun.opened.find((e) => e.playerId === player.id && e.bag.type === 'pass').bag.passedTo = id;
  fun.opened.push({ playerId: id, bag: { type: 'dare', text: bag.text, passedTo: null, fromPlayerId: player.id } });
}

// ---------- Kết thúc ----------

export function finish(room) {
  if (!['revealed', 'voteResults', 'lixi'].includes(room.phase)) wrongPhase('Chưa kết thúc được ở bước này.');
  if (room.lixi?.money?.bags.some((b) => !b.openedBy)) {
    fail(409, 'BAGS_UNOPENED', 'Còn bao tiền chưa lật. Bấm "Lật hộ bao còn lại" trước nhé.');
  }
  room.phase = 'finished';
}

function payouts(money) {
  if (!money.bags.length || money.bags.some((b) => !b.openedBy)) return null;
  const totals = new Map();
  for (const b of money.bags) totals.set(b.openedBy, (totals.get(b.openedBy) ?? 0) + b.amount);
  return [...totals].map(([playerId, amount]) => ({ playerId, amount })).sort((a, b) => b.amount - a.amount);
}

export function summary(room) {
  if (room.phase !== 'finished') wrongPhase('Kết thúc phòng rồi mới có thiệp tổng kết.');
  const players = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    fortuneName: p.fortune?.name ?? null,
    titles: (room.vote?.results ?? [])
      .filter((r) => r.winnerIds.includes(p.id))
      .map((r) => room.vote.questions.find((q) => q.id === r.questionId).title),
  }));

  // Bao to nhất là một bao đơn lẻ; bằng nhau thì lấy bao đứng trước.
  const money = room.lixi?.money;
  const top = money && payouts(money) ? [...money.bags].sort((a, b) => b.amount - a.amount)[0] : null;
  const topBag = top ? { playerId: top.openedBy, amount: top.amount } : null;

  const lines = [`Xin xăm cả nhà: ${room.name} (Tết 2027)`, ''];
  for (const p of players) {
    const titles = p.titles.length ? ` | Danh hiệu: ${p.titles.join(', ')}` : '';
    lines.push(`• ${p.name}: ${p.fortuneName ?? 'Chưa rút quẻ'}${titles}`);
  }
  if (topBag) {
    const winner = room.players.find((p) => p.id === topBag.playerId).name;
    lines.push('', `Bao lì xì to nhất: ${winner} (${topBag.amount.toLocaleString('vi-VN')}đ)`);
  }
  lines.push('', 'Chúc cả nhà năm mới vạn sự như ý!');
  return { roomName: room.name, players, topBag, shareText: lines.join('\n') };
}

// ---------- Trạng thái lọc theo người xem ----------

// Ảnh QR không đi kèm trạng thái phòng (tới ~1 MB); FE tải riêng theo `qrPath` và trình duyệt nhớ lại.
function paymentView(code, { qrImage, qrId, ...info }) {
  return { ...info, qrPath: qrImage ? `/rooms/${code}/qr/${qrId}` : null };
}

function moneyView(code, money, viewer) {
  const entries = Object.entries(money.contributions).map(([playerId, amount]) => ({ playerId, amount }));
  return {
    payment: money.payment && paymentView(code, money.payment),
    total: sum(entries.map((e) => e.amount)),
    contributorIds: entries.map((e) => e.playerId),
    ...(viewer.isHost && { contributions: entries }),
    recipientIds: money.recipientIds,
    bagsPerPerson: money.bagsPerPerson,
    bags: money.bags.map((b) => ({ id: b.id, openedBy: b.openedBy, amount: b.openedBy ? b.amount : null })),
    payouts: payouts(money),
  };
}

export function view(room, viewer) {
  const revealed = room.phase !== 'lobby';
  const { vote, lixi } = room;
  return {
    code: room.code,
    name: room.name,
    phase: room.phase,
    version: room.version,
    me: {
      playerId: viewer.id,
      isHost: viewer.isHost,
      // quẻ niêm phong tới khi lật, kể cả với người rút
      fortune: revealed ? viewer.fortune : null,
      votes: viewer.votes,
      funBag: viewer.funBag,
      contribution: lixi?.money?.contributions[viewer.id] ?? null,
    },
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isHost: p.isHost,
      hasDrawn: Boolean(p.fortune),
      hasVoted: Object.keys(p.votes).length > 0,
      fortune: revealed ? p.fortune : null,
    })),
    reveal: room.reveal,
    vote: vote && {
      questions: vote.questions,
      votedCount: room.players.filter((p) => Object.keys(p.votes).length > 0).length,
      results: vote.results,
    },
    lixi: lixi && {
      mode: lixi.mode,
      money: lixi.money && moneyView(room.code, lixi.money, viewer),
      fun: lixi.fun,
    },
  };
}
