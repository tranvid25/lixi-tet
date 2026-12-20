import { normalizeRoomCode } from './format.ts';

const TOKEN_PREFIX = 'xinxam_token_';
const LAST_ROOM_KEY = 'xinxam_last_room';

export function getRoomToken(code: string): string | null {
  try {
    const key = TOKEN_PREFIX + normalizeRoomCode(code);
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function setRoomToken(code: string, token: string): void {
  try {
    const normalized = normalizeRoomCode(code);
    localStorage.setItem(TOKEN_PREFIX + normalized, token);
    localStorage.setItem(LAST_ROOM_KEY, normalized);
  } catch {
    // ignore storage errors (private mode)
  }
}

export function removeRoomToken(code: string): void {
  try {
    localStorage.removeItem(TOKEN_PREFIX + normalizeRoomCode(code));
  } catch {
    // ignore
  }
}

export function getLastRoomCode(): string | null {
  try {
    const val = localStorage.getItem(LAST_ROOM_KEY);
    return val ? normalizeRoomCode(val) : null;
  } catch {
    return null;
  }
}

export function clearLastRoomCode(): void {
  try {
    localStorage.removeItem(LAST_ROOM_KEY);
  } catch {
    // ignore
  }
}

export function getPlayerNamePref(): string {
  try {
    return localStorage.getItem('xinxam_player_name') ?? '';
  } catch {
    return '';
  }
}

export function setPlayerNamePref(name: string): void {
  try {
    localStorage.setItem('xinxam_player_name', name.trim().slice(0, 24));
  } catch {
    // ignore
  }
}
