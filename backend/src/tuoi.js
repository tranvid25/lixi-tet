// Tuổi âm lịch, thần số học và lời bói cho năm Đinh Mùi 2027.
// Ngày Tết tính theo thuật toán âm lịch Việt Nam của Hồ Ngọc Đức.
// Intl 'chinese' không dùng được: lịch Trung lệch lịch Việt vài năm (1985 lệch cả tháng).
import {
  PERSONALITY, MONEY, HEALTH, LOVE, WORK, FRIENDS, STUDY, KID_MONEY, ELDER_LOVE, FAMILY,
} from './content.js';

const YEAR = 2027;

export const CHI = ['ty', 'suu', 'dan', 'meo', 'thin', 'ran', 'ngo', 'mui', 'than', 'dau', 'tuat', 'hoi'];
const CAN_NAMES = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];
const CHI_NAMES = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];
// Nạp âm: mỗi mệnh ứng với 2 năm liền nhau trong vòng 60 năm, bắt đầu từ Giáp Tý.
const NAP_AM = [
  'Hải Trung Kim', 'Lô Trung Hỏa', 'Đại Lâm Mộc', 'Lộ Bàng Thổ', 'Kiếm Phong Kim', 'Sơn Đầu Hỏa',
  'Giản Hạ Thủy', 'Thành Đầu Thổ', 'Bạch Lạp Kim', 'Dương Liễu Mộc', 'Tuyền Trung Thủy', 'Ốc Thượng Thổ',
  'Tích Lịch Hỏa', 'Tùng Bách Mộc', 'Trường Lưu Thủy', 'Sa Trung Kim', 'Sơn Hạ Hỏa', 'Bình Địa Mộc',
  'Bích Thượng Thổ', 'Kim Bạch Kim', 'Phú Đăng Hỏa', 'Thiên Hà Thủy', 'Đại Trạch Thổ', 'Thoa Xuyến Kim',
  'Tang Đố Mộc', 'Đại Khê Thủy', 'Sa Trung Thổ', 'Thiên Thượng Hỏa', 'Thạch Lựu Mộc', 'Đại Hải Thủy',
];

const RAD = Math.PI / 180;
const sin = (degrees) => Math.sin(degrees * RAD);

// Ngày (số ngày Julius) có trăng mới thứ k, theo múi giờ tz.
function newMoon(k, tz) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const mean =
    2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3 +
    0.00033 * sin(166.56 + 132.87 * T - 0.009173 * T2);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mp = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  const correction =
    (0.1734 - 0.000393 * T) * sin(M) + 0.0021 * sin(2 * M) -
    0.4068 * sin(Mp) + 0.0161 * sin(2 * Mp) - 0.0004 * sin(3 * Mp) +
    0.0104 * sin(2 * F) - 0.0051 * sin(M + Mp) - 0.0074 * sin(M - Mp) +
    0.0004 * sin(2 * F + M) - 0.0004 * sin(2 * F - M) - 0.0006 * sin(2 * F + Mp) +
    0.001 * sin(2 * F - Mp) + 0.0005 * sin(2 * Mp + M);
  const deltaT = -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Math.floor(mean + correction - deltaT + 0.5 + tz / 24);
}

// Cung hoàng đạo của mặt trời (0..11, mỗi cung 30°) lúc 0 giờ ngày đó.
function sunSector(day, tz) {
  const T = (day - 0.5 - tz / 24 - 2451545) / 36525;
  const T2 = T * T;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  const delta =
    (1.9146 - 0.004817 * T - 0.000014 * T2) * sin(M) +
    (0.019993 - 0.000101 * T) * sin(2 * M) + 0.00029 * sin(3 * M);
  return Math.floor(((((L0 + delta) % 360) + 360) % 360) / 30);
}

export const julianDay = (year, month, day) => Math.floor(Date.UTC(year, month - 1, day) / 86_400_000) + 2440588;

// Trăng mới mở đầu tháng 11 âm (tháng chứa đông chí) của năm dương `year`.
function month11(year, tz) {
  const k = Math.floor((julianDay(year, 12, 31) - 2415021) / 29.530588853);
  const day = newMoon(k, tz);
  return sunSector(day, tz) >= 9 ? newMoon(k - 1, tz) : day;
}

// Số ngày Julius của mùng 1 Tết. Trước 1968 Việt Nam dùng chung múi giờ lịch với Trung Quốc.
export function tetDay(year) {
  const tz = year < 1968 ? 8 : 7;
  const a11 = month11(year - 1, tz);
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let offset = 2;
  if (month11(year, tz) - a11 > 365) {
    let i = 1;
    let last;
    let sector = sunSector(newMoon(k + i, tz), tz);
    do {
      last = sector;
      i++;
      sector = sunSector(newMoon(k + i, tz), tz);
    } while (sector !== last && i < 14);
    if (offset >= i - 1) offset++; // tháng nhuận nằm trước tháng Giêng
  }
  return newMoon(k + offset, tz);
}

// Cộng các chữ số tới khi còn một chữ số (giữ lại các số trong `keep`).
function reduce(text, keep = []) {
  let n = [...text].reduce((sum, digit) => sum + Number(digit), 0);
  while (n > 9 && !keep.includes(n)) n = [...String(n)].reduce((sum, digit) => sum + Number(digit), 0);
  return n;
}

// "YYYY-MM-DD" (dương lịch) -> những gì cần để bói; null nếu ngày không hợp lệ. Không giữ lại ngày sinh.
export function fromBirthDate(value, now = Date.now()) {
  const match = typeof value === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const time = Date.UTC(year, month - 1, day);
  if (year < 1900 || time > now || new Date(time).toISOString().slice(0, 10) !== value) return null;
  const lunarYear = julianDay(year, month, day) < tetDay(year) ? year - 1 : year;
  return {
    lunarYear,
    avatar: CHI[(lunarYear - 4) % 12],
    lifePath: reduce(`${year}${match[2]}${match[3]}`, [11, 22]), // số chủ đạo
    personalYear: reduce(`${match[3]}${match[2]}${YEAR}`), // năm cá nhân 2027
  };
}

// Quan hệ địa chi với năm Mùi: [tên, điểm, lời luận]
const TAM_HOP = ['tam hợp', 1, 'Tam hợp với năm Mùi: quý nhân đông như khách ngày mùng 1.'];
const BINH = ['bình hoà', 0, 'Không xung không hợp: năm yên, may rủi do tay mình bốc.'];
const WITH_MUI = {
  ty: ['lục hại', -1, 'Tý gặp Mùi là lục hại: ai rủ "mượn đỡ mai trả" thì chạy ngay.'],
  suu: ['lục xung', -1, 'Sửu gặp Mùi là lục xung, trâu húc dê: cãi ít thôi, thắng cũng mệt.'],
  dan: BINH,
  meo: TAM_HOP,
  thin: ['tứ hành xung', 0, 'Thìn gặp Mùi trong tứ hành xung: xung nhẹ, ngủ đủ là qua.'],
  ran: BINH,
  ngo: ['lục hợp', 1, 'Ngọ gặp Mùi là lục hợp: hợp cạ, rủ gì trúng đó.'],
  mui: ['năm tuổi', -1, 'Năm tuổi, Thái Tuế ngồi ngay trước mặt: làm gì cũng nên chậm mà chắc.'],
  than: BINH,
  dau: BINH,
  tuat: ['hình, phá', -1, 'Tuất gặp Mùi là hình, phá: kế hoạch hay đổi phút chót, mua vé loại đổi được.'],
  hoi: TAM_HOP,
};
// Ngũ hành của mệnh so với năm mệnh Thủy: [điểm, lời luận]
const WITH_THUY = {
  Mộc: [1, 'Thủy sinh Mộc: nước năm nay tưới đúng cây, lộc lá xanh um.'],
  Thủy: [0, 'Nước gặp nước: tiền chảy vào thuận, chảy ra cũng thuận.'],
  Kim: [0, 'Kim sinh Thủy: bạn nuôi cả năm, nghĩa là hay phải bao.'],
  Thổ: [0, 'Thổ khắc Thủy: bạn trị được năm nay, vất vả mà được việc.'],
  Hỏa: [-1, 'Thủy khắc Hỏa: đừng nóng, uống ly trà đá rồi hãy rep.'],
};

// Màu và số hợp mệnh (màu bản mệnh + màu tương sinh, số theo Hà Đồ).
const LUCKY = {
  Kim: { colors: ['trắng', 'vàng'], numbers: [4, 9] },
  Mộc: { colors: ['xanh lá', 'đen'], numbers: [3, 8] },
  Thủy: { colors: ['đen', 'trắng'], numbers: [1, 6] },
  Hỏa: { colors: ['đỏ', 'xanh lá'], numbers: [2, 7] },
  Thổ: { colors: ['vàng', 'đỏ'], numbers: [5, 10] },
};

// Tháng âm ứng với một địa chi (tháng Giêng là Dần).
const monthOf = (chi) => ((chi + 10) % 12) + 1;

function lucky(chi, element) {
  // tam hợp (cách nhau 4) và lục hợp
  const friends = [(chi + 4) % 12, (chi + 8) % 12, (13 - chi) % 12];
  return {
    ...LUCKY[element],
    friends: friends.map((c) => CHI_NAMES[c]),
    goodMonths: friends.map(monthOf).sort((a, b) => a - b),
    carefulMonth: monthOf((chi + 6) % 12), // tháng lục xung với tuổi
  };
}

export const ageIn2027 = (born) => YEAR - born.lunarYear;

function sections(born) {
  const age = ageIn2027(born);
  const year = born.personalYear - 1;
  const middle =
    age < 16
      ? [['love', 'Bạn bè', FRIENDS[year]], ['money', 'Heo đất', KID_MONEY[year]], ['work', 'Học hành', STUDY[year]]]
      : age >= 60
        ? [['love', 'Tình cảm', ELDER_LOVE[year]], ['money', 'Tài lộc', MONEY[born.lifePath]], ['work', 'Gia đạo', FAMILY[year]]]
        : [['love', 'Tình duyên', LOVE[year]], ['money', 'Tài lộc', MONEY[born.lifePath]], ['work', 'Công việc', WORK[year]]];
  return [
    ['self', 'Tính cách', PERSONALITY[born.lifePath]],
    ...middle,
    ['health', 'Sức khỏe', HEALTH[(born.lunarYear - 4) % 12]],
  ].map(([key, title, text]) => ({ key, title, text }));
}

// Ghép lời bói vào quẻ đã rút. Quẻ là ngẫu nhiên, còn mọi thứ thêm vào đây chỉ phụ thuộc ngày sinh.
// Mệnh cộng trừ điểm Tiền, địa chi cộng trừ Tình và Sức khỏe.
export function readFortune(fortune, born) {
  const { lunarYear, lifePath, personalYear } = born;
  const chi = (lunarYear - 4) % 12;
  const napAm = NAP_AM[Math.floor(((lunarYear - 4) % 60) / 2)];
  const element = napAm.split(' ').at(-1);
  const [relation, chiScore, chiText] = WITH_MUI[CHI[chi]];
  const [menhScore, menhText] = WITH_THUY[element];
  const clamp = (n) => Math.min(5, Math.max(1, n));
  const stats = {
    money: clamp(fortune.stats.money + menhScore),
    love: clamp(fortune.stats.love + chiScore),
    health: clamp(fortune.stats.health + chiScore),
  };
  const score = stats.money + stats.love + stats.health;
  return {
    ...fortune,
    stats,
    rank: score >= 13 ? 'Thượng thượng' : score >= 11 ? 'Thượng cát' : 'Trung cát',
    yearReading: {
      canChi: `${CAN_NAMES[(lunarYear - 4) % 10]} ${CHI_NAMES[chi]}`,
      menh: napAm,
      relation,
      text: `${chiText} ${menhText}`,
    },
    reading: { lifePath, personalYear, sections: sections(born), lucky: lucky(chi, element) },
  };
}
