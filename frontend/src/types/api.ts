export type ZodiacId =
  | 'ty'
  | 'suu'
  | 'dan'
  | 'meo'
  | 'thin'
  | 'ran'
  | 'ngo'
  | 'mui'
  | 'than'
  | 'dau'
  | 'tuat'
  | 'hoi';

export type RoomPhase =
  | 'lobby'
  | 'revealed'
  | 'voting'
  | 'voteResults'
  | 'lixi'
  | 'finished';

export type LixiMode = 'money' | 'fun' | 'none';

export interface FortuneStats {
  money: number; // 1..5
  love: number; // 1..5
  health: number; // 1..5
}

export type FortuneRank = 'Thượng thượng' | 'Thượng cát' | 'Trung cát';

export interface YearReading {
  canChi: string;
  menh: string;
  relation: string;
  text: string;
}

export interface ReadingSection {
  key: 'self' | 'love' | 'money' | 'work' | 'health' | string;
  title: string;
  text: string;
}

export interface ReadingLucky {
  colors: string[];
  numbers: number[];
  friends: string[];
  goodMonths: number[];
  carefulMonth: number;
}

export interface FortuneReading {
  lifePath: number;
  personalYear: number;
  sections: ReadingSection[];
  lucky: ReadingLucky;
}

export interface Fortune {
  id: string;
  name: string;
  poem: string;
  verdict: string;
  stats: FortuneStats;
  advice: string;
  rank?: FortuneRank;
  yearReading?: YearReading;
  reading?: FortuneReading;
}

export interface VoteQuestion {
  id: string;
  text: string;
  title: string;
}

export interface VoteTallyEntry {
  playerId: string;
  count: number;
}

export interface VoteResult {
  questionId: string;
  winnerIds: string[];
  tally: VoteTallyEntry[];
}

export interface VoteState {
  questions: VoteQuestion[];
  votedCount: number;
  results: VoteResult[] | null;
}

export interface PaymentInfo {
  bankName: string;
  accountNumber: string;
  accountName: string;
  qrPath: string | null; // đường dẫn ảnh QR, ghép sau API_BASE_URL
}

export interface PaymentInput {
  bankName: string;
  accountNumber: string;
  accountName: string;
  qrImage?: string | null; // không gửi = giữ ảnh cũ, null = gỡ ảnh
}

export interface Contribution {
  playerId: string;
  amount: number;
}

export interface MoneyBag {
  id: string;
  openedBy: string | null;
  amount: number | null;
}

export interface PayoutEntry {
  playerId: string;
  amount: number;
}

export interface MoneyLixiState {
  payment: PaymentInfo | null;
  total: number;
  contributorIds: string[];
  contributions?: Contribution[]; // only visible to host
  recipientIds: string[];
  bagsPerPerson: number;
  bags: MoneyBag[];
  payouts: PayoutEntry[] | null;
}

export type FunBagType = 'wish' | 'dare' | 'pass';

export interface FunBag {
  type: FunBagType;
  text: string;
  passedTo: string | null;
  fromPlayerId: string | null;
}

export interface FunOpenedEntry {
  playerId: string;
  bag: FunBag;
}

export interface FunLixiState {
  opened: FunOpenedEntry[];
}

export interface LixiState {
  mode: LixiMode;
  money: MoneyLixiState | null;
  fun: FunLixiState | null;
}

export interface PlayerPublic {
  id: string;
  name: string;
  avatar: ZodiacId;
  isHost: boolean;
  hasDrawn: boolean;
  hasVoted: boolean;
  fortune: Fortune | null;
}

export interface RevealState {
  revealedAt: string;
  order: string[];
}

export interface MeState {
  playerId: string;
  isHost: boolean;
  fortune: Fortune | null;
  votes: Record<string, string>;
  funBag: FunBag | null;
  contribution?: number | null; // optional extension requested in STATUS.md
}

export interface RoomState {
  code: string;
  name: string;
  phase: RoomPhase;
  version: number;
  me: MeState;
  players: PlayerPublic[];
  reveal: RevealState | null;
  vote: VoteState | null;
  lixi: LixiState | null;
}

export interface RoomPreview {
  code: string;
  name: string;
  playerCount: number;
  takenAvatars: ZodiacId[];
  joinable: boolean;
}

export interface JoinRoomResponse {
  token: string;
  room: RoomState;
}

export interface SummaryPlayer {
  id: string;
  name: string;
  avatar: ZodiacId;
  fortuneName: string | null;
  titles: string[];
}

export interface SummaryResponse {
  roomName: string;
  players: SummaryPlayer[];
  topBag: { playerId: string; amount: number } | null;
  shareText: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
