import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, LogOut, Link2 } from 'lucide-react';
import { api, ensureBackendMode, isMockActive } from './api/client.ts';
import {
  ApiError,
  type JoinRoomResponse,
  type LixiMode,
  type PaymentInfo,
  type RoomPhase,
  type RoomState,
  type SummaryResponse,
} from './types/api.ts';
import { buildInviteLink, getRoomCodeFromUrl } from './utils/format.ts';
import {
  clearLastRoomCode,
  getLastRoomCode,
  getRoomToken,
  setRoomToken,
} from './utils/storage.ts';
import { copyToClipboard } from './utils/image.ts';
import { PetalsBackground } from './components/TetDecor.tsx';
import { ToastStack, type ToastItem, type ToastType } from './components/Toast.tsx';
import { ConfettiBurst } from './components/ConfettiBurst.tsx';
import { DemoDrawer } from './components/DemoDrawer.tsx';
import { HomeScreen } from './screens/HomeScreen.tsx';
import { LobbyScreen } from './screens/LobbyScreen.tsx';
import { RevealScreen } from './screens/RevealScreen.tsx';
import { VotingScreen } from './screens/VotingScreen.tsx';
import { VoteResultsScreen } from './screens/VoteResultsScreen.tsx';
import { LixiScreen } from './screens/LixiScreen.tsx';
import { SummaryScreen } from './screens/SummaryScreen.tsx';

const PHASE_STEPS: Array<{ key: RoomPhase; label: string }> = [
  { key: 'lobby', label: 'Rút quẻ' },
  { key: 'revealed', label: 'Lật quẻ' },
  { key: 'voting', label: 'Bình chọn' },
  { key: 'voteResults', label: 'Danh hiệu' },
  { key: 'lixi', label: 'Lì xì' },
  { key: 'finished', label: 'Thiệp' },
];

export const App: React.FC = () => {
  const [booted, setBooted] = useState(false);
  const [urlRoomCode, setUrlRoomCode] = useState<string | null>(() => getRoomCodeFromUrl());
  const [lastRoomCode, setLastRoomCode] = useState<string | null>(() => getLastRoomCode());
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confettiKey, setConfettiKey] = useState(0);
  const toastIdRef = useRef(0);
  const roomVersionRef = useRef(0);

  const pushToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = ++toastIdRef.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const celebrate = useCallback(() => {
    setConfettiKey((n) => n + 1);
  }, []);

  const updateRoom = useCallback((next: RoomState) => {
    roomVersionRef.current = next.version;
    setRoom(next);
  }, []);

  const resumeRoom = useCallback(
    async (code: string) => {
      const token = getRoomToken(code);
      if (!token) {
        setUrlRoomCode(code);
        return false;
      }
      try {
        const state = await api.getRoom(code, token);
        setActiveToken(token);
        updateRoom(state);
        return true;
      } catch (err: unknown) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
          if (err.code === 'ROOM_NOT_FOUND') clearLastRoomCode();
          setLastRoomCode(getLastRoomCode());
          setUrlRoomCode(code);
        }
        return false;
      }
    },
    [updateRoom]
  );

  // Boot: resolve backend/mock mode and auto-resume if token exists for ?room=CODE
  useEffect(() => {
    let active = true;
    (async () => {
      await ensureBackendMode();
      const fromUrl = getRoomCodeFromUrl();
      if (fromUrl) {
        const token = getRoomToken(fromUrl);
        if (token && active) {
          await resumeRoom(fromUrl);
        }
      }
      if (active) setBooted(true);
    })();
    return () => {
      active = false;
    };
  }, [resumeRoom]);

  // SSE / mock realtime version listener
  useEffect(() => {
    if (!room || !activeToken) return;
    const code = room.code;
    const token = activeToken;
    const unsubscribe = api.subscribeRoomVersion(code, (version) => {
      if (version > roomVersionRef.current) {
        api
          .getRoom(code, token)
          .then((latest) => updateRoom(latest))
          .catch(() => {
            // ignore transient poll glitch
          });
      }
    });
    return unsubscribe;
  }, [room?.code, activeToken, updateRoom]);

  // Fetch summary whenever room transitions to finished
  useEffect(() => {
    if (!room || !activeToken || room.phase !== 'finished') {
      setSummary(null);
      return;
    }
    let cancelled = false;
    setSummaryLoading(true);
    api
      .getSummary(room.code, activeToken)
      .then((res) => {
        if (!cancelled) setSummary(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) pushToast(err instanceof Error ? err.message : 'Chưa tải được thiệp.', 'error');
      })
      .finally(() => {
        if (!cancelled) setSummaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [room?.code, room?.phase, activeToken, pushToast]);

  const handleEnterRoom = (res: JoinRoomResponse) => {
    setRoomToken(res.room.code, res.token);
    setActiveToken(res.token);
    setLastRoomCode(res.room.code);
    updateRoom(res.room);
    if (typeof window !== 'undefined') {
      const nextUrl = `${window.location.pathname}?room=${res.room.code}`;
      window.history.replaceState({}, '', nextUrl);
    }
  };

  const handleLeaveToHome = () => {
    setRoom(null);
    setActiveToken(null);
    setSummary(null);
    setUrlRoomCode(null);
    setLastRoomCode(getLastRoomCode());
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleSwitchMockPlayer = (_playerId: string, token: string) => {
    if (!room) return;
    setActiveToken(token);
    setRoomToken(room.code, token);
    api
      .getRoom(room.code, token)
      .then((state) => updateRoom(state))
      .catch(() => pushToast('Không chuyển được người chơi.', 'error'));
  };

  const wrap =
    <T extends unknown[]>(fn: (code: string, token: string, ...args: T) => Promise<RoomState>) =>
    async (...args: T) => {
      if (!room || !activeToken) return;
      const next = await fn(room.code, activeToken, ...args);
      updateRoom(next);
    };

  if (!booted) {
    return (
      <div className="app-shell">
        <PetalsBackground />
        <main className="app-main" style={{ display: 'grid', placeItems: 'center', minHeight: '70dvh' }}>
          <div style={{ textAlign: 'center', color: 'var(--crimson-900)', fontWeight: 700 }}>
            Đang mở cửa phòng Tết…
          </div>
        </main>
      </div>
    );
  }

  const currentPhaseIdx = room ? PHASE_STEPS.findIndex((s) => s.key === room.phase) : 0;

  return (
    <div className="app-shell">
      <PetalsBackground />
      <ToastStack toasts={toasts} />
      <ConfettiBurst burstKey={confettiKey} />

      {!room ? (
        <HomeScreen
          initialRoomCode={urlRoomCode}
          lastRoomCode={lastRoomCode}
          onEnterRoom={handleEnterRoom}
          onResumeRoom={resumeRoom}
          onToast={pushToast}
        />
      ) : (
        <>
          <header className="topbar">
            <div className="topbar-inner">
              <div className="topbar-brand">
                <div className="topbar-seal" aria-hidden="true">福</div>
                <div className="topbar-room-meta">
                  <div className="topbar-room-name">{room.name}</div>
                  <div className="field-hint" style={{ fontSize: 11.5 }}>
                    <span className="live-dot" aria-hidden="true" />
                    {room.me.isHost ? 'Chủ phòng' : 'Thành viên'} · {room.players.length} người
                    {isMockActive() && ' · Demo'}
                  </div>
                </div>
              </div>

              <div className="topbar-actions">
                <button
                  type="button"
                  className="room-code-chip"
                  onClick={async () => {
                    const ok = await copyToClipboard(room.code);
                    pushToast(ok ? `Đã copy mã ${room.code}` : room.code, ok ? 'success' : 'info');
                  }}
                  title="Copy mã phòng"
                >
                  {room.code}
                  <Copy size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={async () => {
                    const link = buildInviteLink(room.code);
                    const ok = await copyToClipboard(link);
                    pushToast(ok ? 'Đã copy link mời!' : link, ok ? 'success' : 'info');
                  }}
                  title="Copy link mời"
                  aria-label="Copy link mời"
                >
                  <Link2 size={17} />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={handleLeaveToHome}
                  title="Về trang chủ"
                  aria-label="Về trang chủ"
                >
                  <LogOut size={17} />
                </button>
              </div>
            </div>

            <nav className="phase-rail" aria-label="Tiến trình phòng">
              {PHASE_STEPS.map((step, idx) => (
                <React.Fragment key={step.key}>
                  <span
                    className={`phase-pill ${
                      idx === currentPhaseIdx ? 'active' : idx < currentPhaseIdx ? 'done' : ''
                    }`}
                  >
                    {idx + 1}. {step.label}
                  </span>
                  {idx < PHASE_STEPS.length - 1 && <span className="phase-sep" aria-hidden="true" />}
                </React.Fragment>
              ))}
            </nav>
          </header>

          {room.phase === 'lobby' && (
            <LobbyScreen
              room={room}
              onDrawFortune={wrap(api.drawFortune)}
              onReveal={wrap(api.reveal)}
              onToast={pushToast}
              onCelebrate={celebrate}
            />
          )}

          {room.phase === 'revealed' && (
            <RevealScreen
              room={room}
              onDrawFortune={wrap(api.drawFortune)}
              onOpenVote={wrap(api.openVote)}
              onSetLixiMode={(mode: LixiMode) => wrap(api.setLixiMode)(mode)}
              onFinish={wrap(api.finish)}
              onToast={pushToast}
              onCelebrate={celebrate}
            />
          )}

          {room.phase === 'voting' && (
            <VotingScreen
              room={room}
              onSubmitVote={wrap(api.submitVote)}
              onCloseVote={wrap(api.closeVote)}
              onToast={pushToast}
            />
          )}

          {room.phase === 'voteResults' && (
            <VoteResultsScreen
              room={room}
              onSetLixiMode={(mode: LixiMode) => wrap(api.setLixiMode)(mode)}
              onFinish={wrap(api.finish)}
              onToast={pushToast}
            />
          )}

          {room.phase === 'lixi' && (
            <LixiScreen
              room={room}
              onSetLixiMode={(mode: LixiMode) => wrap(api.setLixiMode)(mode)}
              onSetPayment={(payment: PaymentInfo) => wrap(api.setPayment)(payment)}
              onSetContribution={wrap(api.setContribution)}
              onCreateBags={wrap(api.createMoneyBags)}
              onDeleteBags={wrap(api.deleteMoneyBags)}
              onOpenBag={wrap(api.openMoneyBag)}
              onOpenRemaining={wrap(api.openRemainingMoneyBags)}
              onOpenFunBag={wrap(api.openFunBag)}
              onPassDare={wrap(api.passFunDare)}
              onFinish={wrap(api.finish)}
              onToast={pushToast}
              onCelebrate={celebrate}
            />
          )}

          {room.phase === 'finished' && (
            <SummaryScreen
              summary={summary}
              loading={summaryLoading}
              onBackHome={handleLeaveToHome}
              onToast={pushToast}
            />
          )}

          {isMockActive() && (
            <DemoDrawer
              room={room}
              onSwitchPlayer={handleSwitchMockPlayer}
              onToast={pushToast}
            />
          )}
        </>
      )}
    </div>
  );
};
