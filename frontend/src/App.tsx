import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, LogOut, Link2, ScrollText, RotateCcw, Volume2, VolumeX, EllipsisVertical } from 'lucide-react';
import { api } from './api/client.ts';
import {
  ApiError,
  type JoinRoomResponse,
  type LixiMode,
  type PaymentInput,
  type RoomPhase,
  type RoomState,
  type SummaryResponse,
} from './types/api.ts';
import { buildInviteLink, getRoomCodeFromUrl } from './utils/format.ts';
import {
  clearLastRoomCode,
  getLastRoomCode,
  getRoomToken,
  getSavedFortune,
  removeRoomToken,
  setRoomToken,
  setSavedFortune,
  type SavedFortune,
} from './utils/storage.ts';
import { isSoundMuted, playRevealSound, setSoundMuted } from './utils/sound.ts';
import { copyToClipboard } from './utils/image.ts';
import { PetalsBackground } from './components/TetDecor.tsx';
import { ToastStack, type ToastItem, type ToastType } from './components/Toast.tsx';
import { ConfettiBurst } from './components/ConfettiBurst.tsx';
import { Modal } from './components/Modal.tsx';
import { FortuneSlip } from './components/FortuneSlip.tsx';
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
  const [savedFortune, setSavedFortuneState] = useState<SavedFortune | null>(() => getSavedFortune());
  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [activeToken, setActiveToken] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [bootError, setBootError] = useState<{ code: string; message: string } | null>(null);
  const [showMyFortune, setShowMyFortune] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confettiKey, setConfettiKey] = useState(0);
  const toastIdRef = useRef(0);
  const roomVersionRef = useRef(0);
  const prevPhaseRef = useRef<RoomPhase | null>(null);
  const railRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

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
    if (prevPhaseRef.current === 'lobby' && next.phase === 'revealed') {
      playRevealSound();
    }
    prevPhaseRef.current = next.phase;
    roomVersionRef.current = next.version;
    if (next.me.fortune) {
      const me = next.players.find((p) => p.id === next.me.playerId);
      if (me) {
        const saved: SavedFortune = {
          roomName: next.name,
          playerName: me.name,
          avatar: me.avatar,
          fortune: next.me.fortune,
          savedAt: Date.now(),
        };
        setSavedFortune(saved);
        setSavedFortuneState(saved);
      }
    }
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
        setBootError(null);
        updateRoom(state);
        return true;
      } catch (err: unknown) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
          if (err.code === 'ROOM_NOT_FOUND') {
            removeRoomToken(code);
            clearLastRoomCode();
            setUrlRoomCode(null);
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', window.location.pathname);
            }
            pushToast('Phòng này đã hết hạn hoặc bị huỷ.', 'info');
          } else {
            setUrlRoomCode(code);
          }
          setLastRoomCode(getLastRoomCode());
          setBootError(null);
          return false;
        }
        setBootError({
          code,
          message: err instanceof Error ? err.message : 'Không kết nối được tới máy chủ. Vui lòng thử lại.',
        });
        pushToast(err instanceof Error ? err.message : 'Không kết nối được tới máy chủ.', 'error');
        return false;
      }
    },
    [updateRoom, pushToast]
  );

  // Thanh tiến trình cuộn ngang: đưa bước hiện tại vào giữa để luôn thấy mình đang ở đâu
  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.querySelector<HTMLElement>('.phase-pill.active');
    if (!rail || !active) return;
    const delta =
      active.getBoundingClientRect().left -
      rail.getBoundingClientRect().left -
      (rail.clientWidth - active.offsetWidth) / 2;
    rail.scrollBy({ left: delta, behavior: 'smooth' });
  }, [room?.phase, Boolean(room), booted]);

  // Menu phòng: bấm ra ngoài hoặc nhấn Esc thì đóng
  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Boot: auto-resume if token exists for ?room=CODE (always calls real backend)
  useEffect(() => {
    let active = true;
    (async () => {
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
    prevPhaseRef.current = null;
    setRoom(null);
    setActiveToken(null);
    setSummary(null);
    setBootError(null);
    setShowMyFortune(false);
    setUrlRoomCode(null);
    setLastRoomCode(getLastRoomCode());
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const toggleSound = () => {
    // không gọi pushToast trong hàm cập nhật state: React có thể chạy hàm đó hai lần
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    pushToast(next ? 'Đã tắt âm thanh.' : 'Đã bật âm thanh.', 'info');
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
  const mePlayer = room ? room.players.find((p) => p.id === room.me.playerId) : undefined;
  const showMyFortuneBtn = Boolean(
    room?.me.fortune && ['voting', 'voteResults', 'lixi', 'finished'].includes(room.phase)
  );

  return (
    <div className="app-shell">
      <PetalsBackground />
      <ToastStack toasts={toasts} />
      <ConfettiBurst burstKey={confettiKey} />

      {!room && bootError ? (
        <main className="app-main" style={{ display: 'grid', placeItems: 'center', minHeight: '75dvh' }}>
          <div className="card card-ornate stack" style={{ textAlign: 'center', maxWidth: 380, width: '100%' }}>
            <h2 style={{ fontSize: 21, color: 'var(--crimson-900)' }}>Không kết nối được máy chủ</h2>
            <p className="field-hint">{bootError.message}</p>
            <div className="grid-2">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  setBootError(null);
                  await resumeRoom(bootError.code);
                }}
              >
                <RotateCcw size={14} /> Thử lại
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLeaveToHome}>
                Về trang chủ
              </button>
            </div>
          </div>
        </main>
      ) : !room ? (
        <HomeScreen
          initialRoomCode={urlRoomCode}
          lastRoomCode={lastRoomCode}
          savedFortune={savedFortune}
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
                  <div
                    className="field-hint"
                    style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                  >
                    <span className="live-dot" aria-hidden="true" />
                    {room.players.length} người · {room.me.isHost ? 'Chủ phòng' : 'Khách'}
                  </div>
                </div>
              </div>

              <div className="topbar-actions">
                {/* Ở sảnh chờ mã phòng đã hiện to bên dưới, ẩn đi cho tên phòng đủ chỗ */}
                {room.phase !== 'lobby' && (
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
                )}
                <div className="room-menu" ref={menuRef}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="Menu phòng"
                    aria-haspopup="menu"
                    aria-expanded={menuOpen}
                  >
                    <EllipsisVertical size={18} />
                  </button>
                  {menuOpen && (
                    <div className="room-menu-list anim-pop-in" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        className="room-menu-item"
                        onClick={async () => {
                          setMenuOpen(false);
                          const link = buildInviteLink(room.code);
                          const ok = await copyToClipboard(link);
                          pushToast(ok ? 'Đã copy link mời!' : link, ok ? 'success' : 'info');
                        }}
                      >
                        <Link2 size={16} /> Copy link mời
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="room-menu-item"
                        onClick={() => {
                          setMenuOpen(false);
                          toggleSound();
                        }}
                      >
                        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                        {muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        className="room-menu-item"
                        onClick={() => {
                          setMenuOpen(false);
                          handleLeaveToHome();
                        }}
                      >
                        <LogOut size={16} /> Về trang chủ
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <nav className="phase-rail" aria-label="Tiến trình phòng" ref={railRef}>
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

          {showMyFortuneBtn && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 12px 0' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ borderRadius: 'var(--radius-full)', minHeight: 32, padding: '4px 12px', fontSize: 12.5 }}
                onClick={() => setShowMyFortune(true)}
              >
                <ScrollText size={13} />
                Quẻ của tôi
              </button>
            </div>
          )}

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
              onSetPayment={(payment: PaymentInput) => wrap(api.setPayment)(payment)}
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

          {room.me.fortune && (
            <Modal
              open={showMyFortune}
              onClose={() => setShowMyFortune(false)}
              title="Quẻ của tôi"
            >
              <FortuneSlip
                fortune={room.me.fortune}
                player={mePlayer}
                lockedBadge
                allowShare
                shareOwnerName={mePlayer?.name}
                shareOwnerAvatar={mePlayer?.avatar}
                onToast={pushToast}
              />
            </Modal>
          )}
        </>
      )}
    </div>
  );
};
