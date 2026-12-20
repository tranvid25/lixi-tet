import { API_BASE_URL } from '../config.ts';
import {
  ApiError,
  type ApiErrorPayload,
  type JoinRoomResponse,
  type LixiMode,
  type PaymentInput,
  type RoomPreview,
  type RoomState,
  type SummaryResponse,
} from '../types/api.ts';
import { normalizeRoomCode } from '../utils/format.ts';

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Không kết nối được tới máy chủ. Vui lòng thử lại.');
  }

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const payload = json as ApiErrorPayload | null;
    const code = payload?.error?.code ?? 'INTERNAL';
    const message = payload?.error?.message ?? 'Có lỗi xảy ra, vui lòng thử lại.';
    throw new ApiError(res.status, code, message);
  }

  return json as T;
}

function r(code: string): string {
  return encodeURIComponent(normalizeRoomCode(code));
}

export const api = {
  async createRoom(roomName: string, playerName: string, birthDate: string): Promise<JoinRoomResponse> {
    return request<JoinRoomResponse>('/rooms', {
      method: 'POST',
      body: { roomName, playerName, birthDate },
    });
  },

  async previewRoom(code: string): Promise<RoomPreview> {
    return request<RoomPreview>(`/rooms/${r(code)}/preview`);
  },

  async joinRoom(code: string, playerName: string, birthDate: string): Promise<JoinRoomResponse> {
    return request<JoinRoomResponse>(`/rooms/${r(code)}/players`, {
      method: 'POST',
      body: { playerName, birthDate },
    });
  },

  async getRoom(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}`, { token });
  },

  async drawFortune(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/fortune`, {
      method: 'POST',
      token,
      body: {},
    });
  },

  async reveal(code: string, token: string, force = false): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/reveal`, {
      method: 'POST',
      token,
      body: { force },
    });
  },

  async openVote(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/vote/open`, {
      method: 'POST',
      token,
      body: {},
    });
  },

  async submitVote(code: string, token: string, votes: Record<string, string>): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/vote`, {
      method: 'PUT',
      token,
      body: { votes },
    });
  },

  async closeVote(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/vote/close`, {
      method: 'POST',
      token,
      body: {},
    });
  },

  async setLixiMode(code: string, token: string, mode: LixiMode): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/lixi/mode`, {
      method: 'PUT',
      token,
      body: { mode },
    });
  },

  async setPayment(code: string, token: string, payment: PaymentInput): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/lixi/money/payment`, {
      method: 'PUT',
      token,
      body: payment,
    });
  },

  async setContribution(code: string, token: string, playerId: string, amount: number): Promise<RoomState> {
    return request<RoomState>(
      `/rooms/${r(code)}/lixi/money/contributions/${encodeURIComponent(playerId)}`,
      {
        method: 'PUT',
        token,
        body: { amount },
      }
    );
  },

  async createMoneyBags(
    code: string,
    token: string,
    recipientIds: string[],
    bagsPerPerson: number
  ): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/lixi/money/bags`, {
      method: 'POST',
      token,
      body: { recipientIds, bagsPerPerson },
    });
  },

  async deleteMoneyBags(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/lixi/money/bags`, {
      method: 'DELETE',
      token,
    });
  },

  async openMoneyBag(code: string, token: string, bagId: string): Promise<RoomState> {
    return request<RoomState>(
      `/rooms/${r(code)}/lixi/money/bags/${encodeURIComponent(bagId)}/open`,
      {
        method: 'POST',
        token,
        body: {},
      }
    );
  },

  async openRemainingMoneyBags(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/lixi/money/bags/open-remaining`, {
      method: 'POST',
      token,
      body: {},
    });
  },

  async openFunBag(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/lixi/fun/bag`, {
      method: 'POST',
      token,
      body: {},
    });
  },

  async passFunDare(code: string, token: string, toPlayerId: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/lixi/fun/pass`, {
      method: 'POST',
      token,
      body: { toPlayerId },
    });
  },

  async finish(code: string, token: string): Promise<RoomState> {
    return request<RoomState>(`/rooms/${r(code)}/finish`, {
      method: 'POST',
      token,
      body: {},
    });
  },

  async getSummary(code: string, token: string): Promise<SummaryResponse> {
    return request<SummaryResponse>(`/rooms/${r(code)}/summary`, { token });
  },

  subscribeRoomVersion(
    code: string,
    onVersion: (version: number) => void
  ): () => void {
    const normalized = normalizeRoomCode(code);
    let closed = false;
    let source: WebSocket | null = null;
    let retryTimer: number | null = null;
    let pingTimer: number | null = null;
    let delay = 1000;

    const clearPing = () => {
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
    };

    const connect = () => {
      if (closed) return;
      const url = new URL(`${API_BASE_URL}/rooms/${r(normalized)}/ws`, window.location.href);
      url.protocol = url.protocol.replace('http', 'ws');
      const ws = new WebSocket(url);
      source = ws;

      ws.onopen = () => {
        delay = 1000;
        clearPing();
        pingTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send('ping');
          }
        }, 30_000);
      };

      ws.onmessage = (ev) => {
        if (ev.data === 'pong') return;
        try {
          const data = JSON.parse(String(ev.data)) as { version?: number };
          if (typeof data.version === 'number') onVersion(data.version);
        } catch {
          // ignore malformed message
        }
      };

      ws.onclose = () => {
        clearPing();
        if (source === ws) source = null;
        if (!closed) {
          retryTimer = window.setTimeout(connect, delay);
          delay = Math.min(delay * 2, 12000);
        }
      };
    };

    connect();

    return () => {
      closed = true;
      clearPing();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      source?.close();
    };
  },
};
