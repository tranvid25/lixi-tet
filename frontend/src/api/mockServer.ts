import {
  ApiError,
  type Fortune,
  type FunBag,
  type JoinRoomResponse,
  type LixiMode,
  type PaymentInfo,
  type RoomPreview,
  type RoomState,
  type SummaryResponse,
  type VoteResult,
  type ZodiacId,
} from '../types/api.ts';
import {
  isValidVndContribution,
  normalizeRoomCode,
  splitMoneyRandomly,
} from '../utils/format.ts';
import {
  MOCK_DEMO_GUESTS,
  MOCK_FORTUNES,
  MOCK_FUN_DARES,
  MOCK_FUN_WISHES,
  MOCK_VOTE_QUESTIONS,
} from './mockData.ts';

interface InternalPlayer {
  id: string;
  name: string;
  avatar: ZodiacId;
  token: string;
  isHost: boolean;
  fortune: Fortune | null;
  votes: Record<string, string>;
  funBag: FunBag | null;
}

interface InternalRoom {
  code: string;
  name: string;
  phase: RoomState['phase'];
  version: number;
  players: InternalPlayer[];
  reveal: { revealedAt: string; order: string[] } | null;
  vote: {
    opened: boolean;
    closed: boolean;
    results: VoteResult[] | null;
  } | null;
  lixi: {
    mode: LixiMode;
    money: {
      payment: PaymentInfo | null;
      contributions: Record<string, number>;
      recipientIds: string[];
      bagsPerPerson: number;
      bags: Array<{ id: string; openedBy: string | null; amount: number }>;
      payouts: Array<{ playerId: string; amount: number }> | null;
    } | null;
    fun: {
      opened: Array<{ playerId: string; bag: FunBag }>;
    } | null;
  } | null;
}

const STORAGE_KEY = 'xinxam_mock_rooms_v1';
const SAFE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

type Listener = (code: string, version: number) => void;
const listeners = new Set<Listener>();

let roomsCache: Record<string, InternalRoom> | null = null;

function loadRooms(): Record<string, InternalRoom> {
  if (roomsCache) return roomsCache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    roomsCache = raw ? (JSON.parse(raw) as Record<string, InternalRoom>) : {};
  } catch {
    roomsCache = {};
  }
  return roomsCache;
}

function saveRooms(rooms: Record<string, InternalRoom>): void {
  roomsCache = rooms;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
  } catch {
    // ignore quota issues in mock
  }
}

function emit(room: InternalRoom): void {
  room.version += 1;
  saveRooms(loadRooms());
  listeners.forEach((fn) => fn(room.code, room.version));
}

export function subscribeMockEvents(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function genId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

function genCode(): string {
  const rooms = loadRooms();
  let code = '';
  do {
    code = Array.from({ length: 6 }, () => SAFE_CHARS[Math.floor(Math.random() * SAFE_CHARS.length)]).join('');
  } while (rooms[code]);
  return code;
}

function getRoomOrThrow(code: string): InternalRoom {
  const room = loadRooms()[normalizeRoomCode(code)];
  if (!room) {
    throw new ApiError(404, 'ROOM_NOT_FOUND', 'Không tìm thấy phòng hoặc phòng đã bị xoá.');
  }
  return room;
}

function authPlayer(room: InternalRoom, token: string | null): InternalPlayer {
  const p = room.players.find((item) => item.token === token);
  if (!p) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Phiên đăng nhập không hợp lệ cho phòng này.');
  }
  return p;
}

function assertHost(player: InternalPlayer): void {
  if (!player.isHost) {
    throw new ApiError(403, 'HOST_ONLY', 'Chỉ chủ phòng mới thực hiện được thao tác này.');
  }
}

function pickFortune(room: InternalRoom): Fortune {
  const usedIds = new Set(room.players.map((p) => p.fortune?.id).filter(Boolean));
  const pool = MOCK_FORTUNES.filter((f) => !usedIds.has(f.id));
  const list = pool.length > 0 ? pool : MOCK_FORTUNES;
  return list[Math.floor(Math.random() * list.length)];
}

function buildShareText(room: InternalRoom, topBag: SummaryResponse['topBag']): string {
  const lines = [`Xin xăm cả nhà — ${room.name} (Tết 2027)`];
  lines.push('------------------------');
  const titleMap = computeTitleMap(room);
  for (const p of room.players) {
    const f = p.fortune?.name ?? 'Chưa rút quẻ';
    const titles = titleMap[p.id] ?? [];
    const suffix = titles.length ? ` | Danh hiệu: ${titles.join(', ')}` : '';
    lines.push(`• ${p.name}: ${f}${suffix}`);
  }
  if (topBag) {
    const winner = room.players.find((p) => p.id === topBag.playerId);
    if (winner) {
      lines.push('');
      lines.push(`Bao lì xì to nhất: ${winner.name} (${topBag.amount.toLocaleString('vi-VN')} ₫)`);
    }
  }
  lines.push('');
  lines.push('Chúc cả nhà năm mới vạn sự như ý!');
  return lines.join('\n');
}

function computeTitleMap(room: InternalRoom): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  if (!room.vote?.results) return map;
  for (const res of room.vote.results) {
    const q = MOCK_VOTE_QUESTIONS.find((item) => item.id === res.questionId);
    if (!q) continue;
    for (const pid of res.winnerIds) {
      map[pid] = map[pid] ?? [];
      map[pid].push(q.title);
    }
  }
  return map;
}

function serializeRoom(room: InternalRoom, viewer: InternalPlayer): RoomState {
  const isRevealed = room.phase !== 'lobby';
  const money = room.lixi?.money;

  const myContribution =
    money && money.contributions[viewer.id] > 0 ? money.contributions[viewer.id] : null;

  return {
    code: room.code,
    name: room.name,
    phase: room.phase,
    version: room.version,
    me: {
      playerId: viewer.id,
      isHost: viewer.isHost,
      fortune: viewer.fortune,
      votes: { ...viewer.votes },
      funBag: viewer.funBag ? { ...viewer.funBag } : null,
      contribution: myContribution,
    },
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      isHost: p.isHost,
      hasDrawn: Boolean(p.fortune),
      hasVoted: Object.keys(p.votes).length > 0,
      fortune: isRevealed ? p.fortune : null,
    })),
    reveal: room.reveal ? { ...room.reveal, order: [...room.reveal.order] } : null,
    vote: room.vote
      ? {
          questions: MOCK_VOTE_QUESTIONS,
          votedCount: room.players.filter((p) => Object.keys(p.votes).length > 0).length,
          results: room.vote.results,
        }
      : null,
    lixi: room.lixi
      ? {
          mode: room.lixi.mode,
          money: money
            ? {
                payment: money.payment ? { ...money.payment } : null,
                total: Object.values(money.contributions).reduce((a, b) => a + b, 0),
                contributorIds: Object.entries(money.contributions)
                  .filter(([, amt]) => amt > 0)
                  .map(([pid]) => pid),
                ...(viewer.isHost
                  ? {
                      contributions: Object.entries(money.contributions)
                        .filter(([, amt]) => amt > 0)
                        .map(([playerId, amount]) => ({ playerId, amount })),
                    }
                  : {}),
                recipientIds: [...money.recipientIds],
                bagsPerPerson: money.bagsPerPerson,
                bags: money.bags.map((b) => ({
                  id: b.id,
                  openedBy: b.openedBy,
                  amount: b.openedBy ? b.amount : null,
                })),
                payouts: money.payouts ? [...money.payouts] : null,
              }
            : null,
          fun: room.lixi.fun
            ? {
                opened: room.lixi.fun.opened.map((e) => ({
                  playerId: e.playerId,
                  bag: { ...e.bag },
                })),
              }
            : null,
        }
      : null,
  };
}

function recomputePayoutsIfDone(room: InternalRoom): void {
  const money = room.lixi?.money;
  if (!money || money.bags.length === 0) return;
  if (money.bags.some((b) => !b.openedBy)) {
    money.payouts = null;
    return;
  }
  const totals: Record<string, number> = {};
  for (const bag of money.bags) {
    if (!bag.openedBy) continue;
    totals[bag.openedBy] = (totals[bag.openedBy] ?? 0) + bag.amount;
  }
  money.payouts = Object.entries(totals)
    .map(([playerId, amount]) => ({ playerId, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export const mockServer = {
  createRoom(roomName: string, playerName: string, avatar: ZodiacId): JoinRoomResponse {
    const cleanRoom = roomName.trim();
    const cleanPlayer = playerName.trim();
    if (!cleanRoom || cleanRoom.length > 60) {
      throw new ApiError(400, 'VALIDATION', 'Tên phòng phải từ 1 đến 60 ký tự.');
    }
    if (!cleanPlayer || cleanPlayer.length > 24) {
      throw new ApiError(400, 'VALIDATION', 'Tên của bạn phải từ 1 đến 24 ký tự.');
    }

    const code = genCode();
    const host: InternalPlayer = {
      id: genId('p'),
      name: cleanPlayer,
      avatar,
      token: genId('tok'),
      isHost: true,
      fortune: null,
      votes: {},
      funBag: null,
    };
    const room: InternalRoom = {
      code,
      name: cleanRoom,
      phase: 'lobby',
      version: 1,
      players: [host],
      reveal: null,
      vote: null,
      lixi: null,
    };

    const rooms = loadRooms();
    rooms[code] = room;
    saveRooms(rooms);

    return { token: host.token, room: serializeRoom(room, host) };
  },

  previewRoom(code: string): RoomPreview {
    const room = getRoomOrThrow(code);
    return {
      code: room.code,
      name: room.name,
      playerCount: room.players.length,
      takenAvatars: Array.from(new Set(room.players.map((p) => p.avatar))),
      joinable: room.phase !== 'finished',
    };
  },

  joinRoom(code: string, playerName: string, avatar: ZodiacId): JoinRoomResponse {
    const room = getRoomOrThrow(code);
    if (room.phase === 'finished') {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng này đã kết thúc rồi.');
    }
    if (room.players.length >= 30) {
      throw new ApiError(409, 'ROOM_FULL', 'Phòng đã đủ 30 người.');
    }
    const cleanName = playerName.trim();
    if (!cleanName || cleanName.length > 24) {
      throw new ApiError(400, 'VALIDATION', 'Tên của bạn phải từ 1 đến 24 ký tự.');
    }
    if (room.players.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())) {
      throw new ApiError(409, 'NAME_TAKEN', 'Tên này có người dùng rồi, bạn chọn tên khác nhé.');
    }

    const player: InternalPlayer = {
      id: genId('p'),
      name: cleanName,
      avatar,
      token: genId('tok'),
      isHost: false,
      fortune: null,
      votes: {},
      funBag: null,
    };
    room.players.push(player);
    emit(room);
    return { token: player.token, room: serializeRoom(room, player) };
  },

  getRoom(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const player = authPlayer(room, token);
    return serializeRoom(room, player);
  },

  drawFortune(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const player = authPlayer(room, token);
    if (room.phase === 'finished') {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng đã kết thúc, không rút quẻ được nữa.');
    }
    if (!player.fortune) {
      player.fortune = pickFortune(room);
      if (room.reveal && !room.reveal.order.includes(player.id)) {
        room.reveal.order.push(player.id);
      }
      emit(room);
    }
    return serializeRoom(room, player);
  },

  reveal(code: string, token: string | null, force: boolean): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    if (room.phase !== 'lobby') {
      throw new ApiError(409, 'WRONG_PHASE', 'Chỉ lật quẻ được khi đang ở sảnh chờ.');
    }
    const notDrawn = room.players.filter((p) => !p.fortune);
    if (notDrawn.length > 0 && !force) {
      throw new ApiError(409, 'NOT_ALL_DRAWN', `Còn ${notDrawn.length} người chưa rút quẻ.`);
    }
    room.phase = 'revealed';
    room.reveal = {
      revealedAt: new Date().toISOString(),
      order: room.players.map((p) => p.id),
    };
    emit(room);
    return serializeRoom(room, host);
  },

  openVote(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    if (room.phase !== 'revealed') {
      throw new ApiError(409, 'WRONG_PHASE', 'Chỉ mở bình chọn sau khi lật quẻ.');
    }
    room.phase = 'voting';
    room.vote = { opened: true, closed: false, results: null };
    emit(room);
    return serializeRoom(room, host);
  },

  submitVote(code: string, token: string | null, votes: Record<string, string>): RoomState {
    const room = getRoomOrThrow(code);
    const player = authPlayer(room, token);
    if (room.phase !== 'voting') {
      throw new ApiError(409, 'WRONG_PHASE', 'Hiện chưa mở hoặc đã khoá bình chọn.');
    }
    const qIds = new Set(MOCK_VOTE_QUESTIONS.map((q) => q.id));
    const pIds = new Set(room.players.map((p) => p.id));
    const cleanVotes: Record<string, string> = {};
    for (const [qid, pid] of Object.entries(votes)) {
      if (!qIds.has(qid) || !pIds.has(pid)) {
        throw new ApiError(400, 'VALIDATION', 'Dữ liệu phiếu bầu không hợp lệ.');
      }
      cleanVotes[qid] = pid;
    }
    player.votes = cleanVotes;
    emit(room);
    return serializeRoom(room, player);
  },

  closeVote(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    if (room.phase !== 'voting' || !room.vote) {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng chưa ở bước bình chọn.');
    }

    const results: VoteResult[] = MOCK_VOTE_QUESTIONS.map((q) => {
      const counts: Record<string, number> = {};
      for (const p of room.players) {
        const target = p.votes[q.id];
        if (target) counts[target] = (counts[target] ?? 0) + 1;
      }
      const tally = Object.entries(counts)
        .map(([playerId, count]) => ({ playerId, count }))
        .sort((a, b) => b.count - a.count);
      const maxCount = tally[0]?.count ?? 0;
      const winnerIds = maxCount > 0 ? tally.filter((t) => t.count === maxCount).map((t) => t.playerId) : [];
      return { questionId: q.id, winnerIds, tally };
    });

    room.vote.closed = true;
    room.vote.results = results;
    room.phase = 'voteResults';
    emit(room);
    return serializeRoom(room, host);
  },

  setLixiMode(code: string, token: string | null, mode: LixiMode): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    if (!['revealed', 'voteResults', 'lixi'].includes(room.phase)) {
      throw new ApiError(409, 'WRONG_PHASE', 'Chưa thể chọn kiểu lì xì ở bước này.');
    }
    const moneyLocked = (room.lixi?.money?.bags.length ?? 0) > 0;
    const funLocked = (room.lixi?.fun?.opened.length ?? 0) > 0;
    if (moneyLocked || funLocked) {
      throw new ApiError(409, 'LIXI_STARTED', 'Lì xì đã bắt đầu, không thể đổi chế độ nữa.');
    }
    room.phase = 'lixi';
    if (mode === 'money') {
      room.lixi = {
        mode: 'money',
        money: {
          payment: null,
          contributions: {},
          recipientIds: [],
          bagsPerPerson: 1,
          bags: [],
          payouts: null,
        },
        fun: null,
      };
    } else if (mode === 'fun') {
      room.lixi = { mode: 'fun', money: null, fun: { opened: [] } };
    } else {
      room.lixi = { mode: 'none', money: null, fun: null };
    }
    emit(room);
    return serializeRoom(room, host);
  },

  setPayment(code: string, token: string | null, payment: PaymentInfo): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    if (room.phase !== 'lixi' || room.lixi?.mode !== 'money' || !room.lixi.money) {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng chưa chọn lì xì chủ xị.');
    }
    if (!payment.qrImage && !payment.accountNumber.trim()) {
      throw new ApiError(400, 'VALIDATION', 'Cần nhập số tài khoản hoặc tải ảnh mã QR.');
    }
    room.lixi.money.payment = {
      bankName: payment.bankName.trim(),
      accountNumber: payment.accountNumber.trim(),
      accountName: payment.accountName.trim(),
      qrImage: payment.qrImage,
    };
    emit(room);
    return serializeRoom(room, host);
  },

  setContribution(code: string, token: string | null, playerId: string, amount: number): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    if (room.phase !== 'lixi' || room.lixi?.mode !== 'money' || !room.lixi.money) {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng chưa chọn lì xì chủ xị.');
    }
    if (room.lixi.money.bags.length > 0) {
      throw new ApiError(409, 'BAGS_LOCKED', 'Đã chia bao rồi, huỷ chia bao nếu muốn sửa quỹ.');
    }
    if (!room.players.some((p) => p.id === playerId)) {
      throw new ApiError(404, 'PLAYER_NOT_FOUND', 'Không tìm thấy người chơi.');
    }
    if (!isValidVndContribution(amount)) {
      throw new ApiError(400, 'VALIDATION', 'Số tiền phải là bội số 1.000₫ (từ 0 đến 100.000.000₫).');
    }
    if (amount === 0) {
      delete room.lixi.money.contributions[playerId];
    } else {
      room.lixi.money.contributions[playerId] = amount;
    }
    emit(room);
    return serializeRoom(room, host);
  },

  createMoneyBags(code: string, token: string | null, recipientIds: string[], bagsPerPerson: number): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    const money = room.lixi?.money;
    if (room.phase !== 'lixi' || room.lixi?.mode !== 'money' || !money) {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng chưa chọn lì xì chủ xị.');
    }
    if (money.bags.length > 0) {
      throw new ApiError(409, 'BAGS_LOCKED', 'Bao lì xì đã được chia rồi.');
    }
    const uniqueRecipients = Array.from(new Set(recipientIds));
    if (uniqueRecipients.length === 0 || bagsPerPerson < 1 || bagsPerPerson > 5) {
      throw new ApiError(400, 'VALIDATION', 'Chọn ít nhất 1 người nhận và 1–5 bao mỗi người.');
    }
    for (const rid of uniqueRecipients) {
      if (!room.players.some((p) => p.id === rid)) {
        throw new ApiError(404, 'PLAYER_NOT_FOUND', 'Không tìm thấy người nhận.');
      }
      if ((money.contributions[rid] ?? 0) > 0) {
        throw new ApiError(409, 'CONTRIBUTOR_CANNOT_RECEIVE', 'Người đã góp quỹ thì không được làm người nhận.');
      }
    }
    const total = Object.values(money.contributions).reduce((a, b) => a + b, 0);
    const bagCount = uniqueRecipients.length * bagsPerPerson;
    if (total < bagCount * 1000) {
      throw new ApiError(409, 'FUND_TOO_SMALL', 'Quỹ chưa đủ để chia tối thiểu 1.000₫ mỗi bao.');
    }
    const amounts = splitMoneyRandomly(total, bagCount);
    money.recipientIds = uniqueRecipients;
    money.bagsPerPerson = bagsPerPerson;
    money.bags = amounts.map((amt, idx) => ({
      id: `b${idx + 1}`,
      openedBy: null,
      amount: amt,
    }));
    money.payouts = null;
    emit(room);
    return serializeRoom(room, host);
  },

  deleteMoneyBags(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    const money = room.lixi?.money;
    if (room.phase !== 'lixi' || !money) {
      throw new ApiError(409, 'WRONG_PHASE', 'Không thể huỷ bao ở bước này.');
    }
    if (money.bags.some((b) => b.openedBy)) {
      throw new ApiError(409, 'LIXI_STARTED', 'Đã có người lật bao, không thể huỷ để chia lại.');
    }
    money.bags = [];
    money.recipientIds = [];
    money.payouts = null;
    emit(room);
    return serializeRoom(room, host);
  },

  openMoneyBag(code: string, token: string | null, bagId: string): RoomState {
    const room = getRoomOrThrow(code);
    const player = authPlayer(room, token);
    const money = room.lixi?.money;
    if (room.phase !== 'lixi' || !money) {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng chưa ở bước lì xì.');
    }
    if (!money.recipientIds.includes(player.id)) {
      throw new ApiError(403, 'NOT_RECIPIENT', 'Bạn không nằm trong danh sách người bốc bao đợt này.');
    }
    const bag = money.bags.find((b) => b.id === bagId);
    if (!bag) {
      throw new ApiError(404, 'BAG_NOT_FOUND', 'Không tìm thấy bao lì xì.');
    }
    if (bag.openedBy) {
      throw new ApiError(409, 'BAG_TAKEN', 'Bao này vừa có người nhanh tay bốc mất rồi!');
    }
    const alreadyOpened = money.bags.filter((b) => b.openedBy === player.id).length;
    if (alreadyOpened >= money.bagsPerPerson) {
      throw new ApiError(409, 'BAG_LIMIT', 'Bạn đã bốc đủ số bao của mình rồi.');
    }
    bag.openedBy = player.id;
    recomputePayoutsIfDone(room);
    emit(room);
    return serializeRoom(room, player);
  },

  openRemainingMoneyBags(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    const money = room.lixi?.money;
    if (room.phase !== 'lixi' || !money || money.bags.length === 0) {
      throw new ApiError(409, 'WRONG_PHASE', 'Chưa có bao nào để lật hộ.');
    }
    const needs: string[] = [];
    for (const rid of money.recipientIds) {
      const opened = money.bags.filter((b) => b.openedBy === rid).length;
      for (let i = opened; i < money.bagsPerPerson; i++) needs.push(rid);
    }
    let idx = 0;
    for (const bag of money.bags) {
      if (!bag.openedBy && idx < needs.length) {
        bag.openedBy = needs[idx++];
      }
    }
    recomputePayoutsIfDone(room);
    emit(room);
    return serializeRoom(room, host);
  },

  openFunBag(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const player = authPlayer(room, token);
    const fun = room.lixi?.fun;
    if (room.phase !== 'lixi' || room.lixi?.mode !== 'fun' || !fun) {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng chưa mở lì xì vui.');
    }
    if (!player.funBag) {
      const roll = Math.random();
      let bag: FunBag;
      if (roll < 0.36) {
        bag = {
          type: 'wish',
          text: MOCK_FUN_WISHES[Math.floor(Math.random() * MOCK_FUN_WISHES.length)],
          passedTo: null,
          fromPlayerId: null,
        };
      } else if (roll < 0.72) {
        bag = {
          type: 'dare',
          text: MOCK_FUN_DARES[Math.floor(Math.random() * MOCK_FUN_DARES.length)],
          passedTo: null,
          fromPlayerId: null,
        };
      } else {
        bag = {
          type: 'pass',
          text: MOCK_FUN_DARES[Math.floor(Math.random() * MOCK_FUN_DARES.length)],
          passedTo: null,
          fromPlayerId: null,
        };
      }
      player.funBag = bag;
      fun.opened.push({ playerId: player.id, bag: { ...bag } });
      emit(room);
    }
    return serializeRoom(room, player);
  },

  passFunDare(code: string, token: string | null, toPlayerId: string): RoomState {
    const room = getRoomOrThrow(code);
    const player = authPlayer(room, token);
    const fun = room.lixi?.fun;
    if (room.phase !== 'lixi' || room.lixi?.mode !== 'fun' || !fun) {
      throw new ApiError(409, 'WRONG_PHASE', 'Phòng chưa mở lì xì vui.');
    }
    if (!player.funBag || player.funBag.type !== 'pass' || player.funBag.passedTo) {
      throw new ApiError(409, 'NO_PASS', 'Bạn không có quyền đẩy thử thách chưa dùng.');
    }
    if (toPlayerId === player.id) {
      throw new ApiError(400, 'VALIDATION', 'Không thể đẩy thử thách cho chính mình.');
    }
    if (!room.players.some((p) => p.id === toPlayerId)) {
      throw new ApiError(404, 'PLAYER_NOT_FOUND', 'Không tìm thấy người nhận thử thách.');
    }
    player.funBag.passedTo = toPlayerId;
    const ownEntry = fun.opened.find((e) => e.playerId === player.id && e.bag.type === 'pass');
    if (ownEntry) ownEntry.bag.passedTo = toPlayerId;
    fun.opened.push({
      playerId: toPlayerId,
      bag: {
        type: 'dare',
        text: player.funBag.text,
        passedTo: null,
        fromPlayerId: player.id,
      },
    });
    emit(room);
    return serializeRoom(room, player);
  },

  finish(code: string, token: string | null): RoomState {
    const room = getRoomOrThrow(code);
    const host = authPlayer(room, token);
    assertHost(host);
    if (!['revealed', 'voteResults', 'lixi'].includes(room.phase)) {
      throw new ApiError(409, 'WRONG_PHASE', 'Chưa thể kết thúc ở bước hiện tại.');
    }
    if (room.lixi?.mode === 'money' && room.lixi.money?.bags.some((b) => !b.openedBy)) {
      throw new ApiError(409, 'BAGS_UNOPENED', 'Còn bao tiền chưa lật. Hãy bấm “Lật hộ bao còn lại” trước nhé.');
    }
    room.phase = 'finished';
    emit(room);
    return serializeRoom(room, host);
  },

  getSummary(code: string, token: string | null): SummaryResponse {
    const room = getRoomOrThrow(code);
    authPlayer(room, token);
    if (room.phase !== 'finished') {
      throw new ApiError(409, 'WRONG_PHASE', 'Chỉ xem được thiệp tổng kết sau khi kết thúc phòng.');
    }
    const titleMap = computeTitleMap(room);
    let topBag: SummaryResponse['topBag'] = null;
    if (room.lixi?.mode === 'money' && room.lixi.money?.payouts?.length) {
      const top = room.lixi.money.payouts[0];
      topBag = { playerId: top.playerId, amount: top.amount };
    }
    return {
      roomName: room.name,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        fortuneName: p.fortune?.name ?? null,
        titles: titleMap[p.id] ?? [],
      })),
      topBag,
      shareText: buildShareText(room, topBag),
    };
  },

  // --- Demo helpers (only exposed in mock mode UI drawer) ---
  demoGetTokenForPlayer(code: string, playerId: string): string | null {
    const room = getRoomOrThrow(code);
    return room.players.find((p) => p.id === playerId)?.token ?? null;
  },

  demoAddGuests(code: string, count = 4): void {
    const room = getRoomOrThrow(code);
    const existingNames = new Set(room.players.map((p) => p.name.toLowerCase()));
    let added = 0;
    for (const g of MOCK_DEMO_GUESTS) {
      if (added >= count || room.players.length >= 30) break;
      if (existingNames.has(g.name.toLowerCase())) continue;
      room.players.push({
        id: genId('p'),
        name: g.name,
        avatar: g.avatar,
        token: genId('tok'),
        isHost: false,
        fortune: null,
        votes: {},
        funBag: null,
      });
      added++;
    }
    if (added > 0) emit(room);
  },

  demoAutoDrawAll(code: string): void {
    const room = getRoomOrThrow(code);
    let changed = false;
    for (const p of room.players) {
      if (!p.fortune) {
        p.fortune = pickFortune(room);
        if (room.reveal && !room.reveal.order.includes(p.id)) room.reveal.order.push(p.id);
        changed = true;
      }
    }
    if (changed) emit(room);
  },

  demoAutoVoteAll(code: string): void {
    const room = getRoomOrThrow(code);
    if (room.phase !== 'voting') return;
    for (const p of room.players) {
      if (Object.keys(p.votes).length > 0) continue;
      const v: Record<string, string> = {};
      for (const q of MOCK_VOTE_QUESTIONS) {
        const pick = room.players[Math.floor(Math.random() * room.players.length)];
        v[q.id] = pick.id;
      }
      p.votes = v;
    }
    emit(room);
  },
};
