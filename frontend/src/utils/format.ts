export function formatVnd(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  return `${safe.toLocaleString('vi-VN')} ₫`;
}

export function formatShortVnd(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  if (safe >= 1_000_000 && safe % 1_000_000 === 0) return `${safe / 1_000_000}tr`;
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(1).replace('.0', '')}tr`;
  if (safe >= 1_000 && safe % 1_000 === 0) return `${safe / 1_000}k`;
  return formatVnd(safe);
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function slugifyFilename(raw: string, fallback = 'tet-2027'): string {
  return (
    raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || fallback
  );
}

export function isValidVndContribution(amount: number): boolean {
  return Number.isInteger(amount) && amount >= 0 && amount <= 100_000_000 && amount % 1000 === 0;
}

export function isValidBirthDate(dateStr: string, today = new Date()): boolean {
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    return false;
  }
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return d.getTime() <= todayUtc;
}

export function buildInviteLink(code: string, origin?: string): string {
  const base = origin ?? (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '');
  const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${cleanBase}/?room=${normalizeRoomCode(code)}`;
}

export function buildInviteMessage(roomName: string, code: string, origin?: string): string {
  const cleanCode = normalizeRoomCode(code);
  const link = buildInviteLink(cleanCode, origin);
  return `Mời cả nhà vô phòng "${roomName.trim()}" xin xăm lấy hên 2027!\nMã phòng: ${cleanCode}\nBấm link vào chơi ngay: ${link}`;
}

export function getRoomCodeFromUrl(search?: string): string | null {
  const qs = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const params = new URLSearchParams(qs);
  const raw = params.get('room');
  if (!raw) return null;
  const code = normalizeRoomCode(raw);
  return code.length === 6 ? code : null;
}

export function getPlayerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function splitMoneyRandomly(total: number, bagCount: number, rng: () => number = Math.random): number[] {
  if (bagCount <= 0) throw new Error('Số bao phải lớn hơn 0');
  const units = Math.floor(total / 1000);
  if (total % 1000 !== 0 || units < bagCount) {
    throw new Error('Quỹ phải là bội số 1.000 và tối thiểu 1.000đ mỗi bao');
  }
  if (bagCount === 1) return [total];

  const remaining = units - bagCount;
  if (remaining === 0) return Array(bagCount).fill(1000);

  // Use skewed weights so there are exciting small and big envelopes (chẵn nghìn, có bao nhỏ, có bao to)
  const weights = Array.from({ length: bagCount }, () => {
    const u = Math.max(0.05, rng());
    return Math.pow(u, 1.85);
  });
  const sumW = weights.reduce((a, b) => a + b, 0);

  const alloc = weights.map((w) => Math.floor((w / sumW) * remaining));
  let left = remaining - alloc.reduce((a, b) => a + b, 0);

  // Distribute rounding leftover randomly so sum matches exactly
  while (left > 0) {
    const idx = Math.floor(rng() * bagCount);
    alloc[idx] += 1;
    left -= 1;
  }

  // Shuffle result
  const result = alloc.map((extra) => (extra + 1) * 1000);
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
