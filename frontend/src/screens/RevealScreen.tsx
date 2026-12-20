import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, RotateCw, Vote, Gift, Flag, CheckCircle2 } from 'lucide-react';
import type { LixiMode, PlayerPublic, RoomState } from '../types/api.ts';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { FortuneSlip } from '../components/FortuneSlip.tsx';
import { Modal } from '../components/Modal.tsx';

interface RevealScreenProps {
  room: RoomState;
  onDrawFortune: () => Promise<void>;
  onOpenVote: () => Promise<void>;
  onSetLixiMode: (mode: LixiMode) => Promise<void>;
  onFinish: () => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onCelebrate: () => void;
}

export const RevealScreen: React.FC<RevealScreenProps> = ({
  room,
  onDrawFortune,
  onOpenVote,
  onSetLixiMode,
  onFinish,
  onToast,
  onCelebrate,
}) => {
  const orderedPlayers = useMemo(() => {
    const order = room.reveal?.order ?? [];
    const byId = new Map(room.players.map((p) => [p.id, p]));
    const result = order.map((id) => byId.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p));
    for (const p of room.players) {
      if (!order.includes(p.id)) result.push(p);
    }
    return result;
  }, [room.players, room.reveal?.order]);

  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [animRun, setAnimRun] = useState(0);
  const [busy, setBusy] = useState(false);
  const [detailPlayer, setDetailPlayer] = useState<PlayerPublic | null>(null);

  // Staggered dramatic reveal following reveal.order
  useEffect(() => {
    const ids = orderedPlayers.map((p) => p.id);
    if (ids.length === 0) return;
    setRevealedIds([]);
    const timers: number[] = [];
    ids.forEach((id, idx) => {
      const t = window.setTimeout(() => {
        setRevealedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }, 280 + idx * 420);
      timers.push(t);
    });
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [room.reveal?.revealedAt, orderedPlayers.length, animRun]);

  const handleDrawLate = async () => {
    setBusy(true);
    try {
      await onDrawFortune();
      onCelebrate();
      onToast('Đã rút bù quẻ thành công!', 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không rút được quẻ.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenVote = async () => {
    setBusy(true);
    try {
      await onOpenVote();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Lỗi mở bình chọn.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSkipToLixi = async () => {
    setBusy(true);
    try {
      await onSetLixiMode('fun');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không thể chuyển sang lì xì.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleFinish = async () => {
    setBusy(true);
    try {
      await onFinish();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không thể kết thúc.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-main wide">
      <div className="stack-lg anim-fade-up">
        <header className="section-heading">
          <span className="section-eyebrow">
            <Sparkles size={13} />
            Khui quẻ đầu xuân
          </span>
          <h1 className="section-title">Quẻ cả nhà 2027</h1>
          <p className="section-sub">Chạm thẻ xem chi tiết</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setAnimRun((n) => n + 1)}
            style={{ marginTop: 2 }}
          >
            <RotateCw size={13} />
            Lật lại
          </button>
        </header>

        {/* Late joiner quick draw */}
        {!room.me.fortune && (
          <div className="banner banner-gold row-between" style={{ flexWrap: 'wrap' }}>
            <span>Bạn chưa có quẻ! Vẫn kịp rút bù để hiện chung với cả nhà.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleDrawLate} disabled={busy}>
              Rút bù ngay
            </button>
          </div>
        )}

        {/* Reveal Grid — True 3D staggered card flip */}
        <div className="flip-grid">
          {orderedPlayers.map((player, idx) => {
            const isFlipped = revealedIds.includes(player.id);
            return (
              <div
                key={`${player.id}-${animRun}`}
                className="flip-scene anim-fade-up"
                style={{ animationDelay: `${idx * 65}ms` }}
              >
                <div className={`flip-card ${isFlipped ? 'flipped' : ''}`}>
                  <div className="flip-face flip-back" aria-hidden={isFlipped}>
                    <ZodiacBadge avatar={player.avatar} size={56} ring />
                    <div style={{ fontWeight: 800, fontSize: 17, color: '#FFF6DF' }}>{player.name}</div>
                    <span className="badge badge-gold">Quẻ #{idx + 1} · Đang mở…</span>
                  </div>
                  <div className="flip-face flip-front" aria-hidden={!isFlipped}>
                    {player.fortune ? (
                      <FortuneSlip
                        fortune={player.fortune}
                        player={player}
                        summary
                        onExpand={() => setDetailPlayer(player)}
                      />
                    ) : (
                      <div
                        className="card"
                        style={{
                          minHeight: 228,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          textAlign: 'center',
                        }}
                      >
                        <ZodiacBadge avatar={player.avatar} size={48} />
                        <div style={{ fontWeight: 700 }}>{player.name}</div>
                        <span className="badge badge-neutral">Chưa rút quẻ</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Non-host info */}
        {!room.me.isHost && (
          <div className="banner banner-jade" style={{ justifyContent: 'center' }}>
            <CheckCircle2 size={16} />
            <span>Đã xem xong quẻ! Chờ chủ phòng mở vòng bình chọn tiếp theo nhé.</span>
          </div>
        )}
      </div>

      {room.me.isHost && (
        <div className="bottom-dock">
          <div className="bottom-dock-inner">
            <div className="dock-row">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={handleOpenVote}
                disabled={busy}
              >
                <Vote size={16} />
                Bình chọn
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={handleSkipToLixi} disabled={busy}>
                <Gift size={16} />
                Lì xì
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={handleFinish} disabled={busy}>
                <Flag size={16} />
                Thiệp
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Detail Modal for reading full fortune slip */}
      <Modal
        open={Boolean(detailPlayer?.fortune)}
        onClose={() => setDetailPlayer(null)}
        title={detailPlayer ? `Quẻ của ${detailPlayer.name}` : ''}
      >
        {detailPlayer?.fortune && (
          <FortuneSlip
            fortune={detailPlayer.fortune}
            player={detailPlayer}
            allowShare={detailPlayer.id === room.me.playerId}
            onToast={onToast}
          />
        )}
      </Modal>
    </main>
  );
};
