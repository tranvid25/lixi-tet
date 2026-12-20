import React, { useState } from 'react';
import { Sparkles, Flame, Forward, HeartHandshake, Send, type LucideIcon } from 'lucide-react';
import type { FunBag, RoomState } from '../types/api.ts';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { Modal } from '../components/Modal.tsx';

interface FunLixiPanelProps {
  room: RoomState;
  onOpenFunBag: () => Promise<void>;
  onPassDare: (toPlayerId: string) => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onCelebrate: () => void;
}

const BAG_STYLE: Record<FunBag['type'], { label: string; badgeClass: string; icon: LucideIcon }> = {
  wish: { label: 'Lời chúc may mắn', badgeClass: 'badge-gold', icon: HeartHandshake },
  dare: { label: 'Thử thách vui', badgeClass: 'badge-crimson', icon: Flame },
  pass: { label: 'Quyền đẩy thử thách', badgeClass: 'badge-jade', icon: Forward },
};

export const FunLixiPanel: React.FC<FunLixiPanelProps> = ({
  room,
  onOpenFunBag,
  onPassDare,
  onToast,
  onCelebrate,
}) => {
  const [opening, setOpening] = useState(false);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [passing, setPassing] = useState(false);

  const playerMap = new Map(room.players.map((p) => [p.id, p]));
  const openedList = room.lixi?.fun?.opened ?? [];
  const myBag = room.me.funBag;
  const otherPlayers = room.players.filter((p) => p.id !== room.me.playerId);

  const handleOpen = async () => {
    setOpening(true);
    try {
      await onOpenFunBag();
      onCelebrate();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Chưa bốc được bao vui.', 'error');
    } finally {
      setOpening(false);
    }
  };

  const handlePass = async (targetId: string) => {
    setPassing(true);
    try {
      await onPassDare(targetId);
      setPassModalOpen(false);
      onCelebrate();
      const target = playerMap.get(targetId);
      onToast(`Đã đẩy thử thách cho ${target?.name ?? 'người chơi'}!`, 'success');
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không đẩy được thử thách.', 'error');
    } finally {
      setPassing(false);
    }
  };

  return (
    <div className="stack-lg">
      {/* Personal Draw Area */}
      {!myBag ? (
        <section className="card card-ornate" style={{ textAlign: 'center', padding: '28px 20px' }}>
          <div className="stack" style={{ alignItems: 'center' }}>
            <span className="section-eyebrow">
              <Sparkles size={13} />
              Lì xì vui · Không dùng tiền
            </span>
            <h3 style={{ fontSize: 24, color: 'var(--crimson-900)' }}>Bốc phong bao bí mật</h3>
            <p className="field-hint" style={{ maxWidth: 340 }}>
              Bên trong có thể là lời chúc đầu năm, một thử thách lầy lội hoặc thẻ quyền đẩy thử thách cho người khác!
            </p>

            <div className="hero-stage" style={{ minHeight: 230, width: '100%' }}>
              <div className="hero-halo" style={{ width: 220, height: 220 }} aria-hidden="true" />
              <div className="hero-glow" style={{ width: 175, height: 175 }} aria-hidden="true" />
              <button
                type="button"
                className="envelope-card envelope-closed"
                style={{ width: 158, height: 214, zIndex: 2 }}
                onClick={handleOpen}
                disabled={opening}
              >
                <div className="envelope-seal">福</div>
                <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--gold-200)', position: 'relative', zIndex: 1 }}>
                  {opening ? 'Đang mở…' : 'Chạm để bốc!'}
                </div>
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="card card-ornate stack anim-unfurl">
          {(() => {
            const meta = BAG_STYLE[myBag.type];
            const Icon = meta.icon;
            const passedToPlayer = myBag.passedTo ? playerMap.get(myBag.passedTo) : null;
            return (
              <>
                <div className="row-between">
                  <span className={`badge ${meta.badgeClass}`}>
                    <Icon size={13} />
                    {meta.label}
                  </span>
                  <span className="badge badge-neutral">Bao của bạn</span>
                </div>

                <p style={{ fontSize: 19, fontWeight: 700, color: 'var(--crimson-900)', lineHeight: 1.45 }}>
                  “{myBag.text}”
                </p>

                {myBag.type === 'pass' && !myBag.passedTo && (
                  <button
                    type="button"
                    className="btn btn-jade btn-lg btn-block"
                    onClick={() => setPassModalOpen(true)}
                    disabled={otherPlayers.length === 0}
                  >
                    <Send size={17} />
                    Đẩy thử thách này cho người khác!
                  </button>
                )}

                {myBag.type === 'pass' && passedToPlayer && (
                  <div className="banner banner-jade">
                    <Forward size={16} />
                    <span>Bạn đã đẩy thử thách này sang cho <strong>{passedToPlayer.name}</strong>!</span>
                  </div>
                )}
              </>
            );
          })()}
        </section>
      )}

      {/* Room Opened Wall */}
      <section className="card stack">
        <div className="row-between">
          <h3 style={{ fontSize: 19, color: 'var(--crimson-900)' }}>Bảng mở bao cả phòng</h3>
          <span className="badge badge-gold tabular">{openedList.length} thẻ</span>
        </div>

        {openedList.length === 0 ? (
          <p className="field-hint">Chưa có ai bốc bao. Bạn mở hàng trước cho nóng máy nhé!</p>
        ) : (
          <div className="stack-sm">
            {openedList.map((entry, idx) => {
              const player = playerMap.get(entry.playerId);
              const fromPlayer = entry.bag.fromPlayerId ? playerMap.get(entry.bag.fromPlayerId) : null;
              const toPlayer = entry.bag.passedTo ? playerMap.get(entry.bag.passedTo) : null;
              const meta = BAG_STYLE[entry.bag.type];
              const Icon = meta.icon;

              return (
                <article key={`${entry.playerId}-${idx}`} className="card-soft stack-sm anim-pop-in">
                  <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                    <div className="row" style={{ gap: 8 }}>
                      {player && <ZodiacBadge avatar={player.avatar} size={32} />}
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>
                          {player?.name ?? entry.playerId}
                        </div>
                        {fromPlayer && (
                          <div style={{ fontSize: 11.5, color: 'var(--crimson-700)', fontWeight: 600 }}>
                            Bị {fromPlayer.name} đẩy thử thách sang
                          </div>
                        )}
                        {toPlayer && (
                          <div style={{ fontSize: 11.5, color: 'var(--jade-700)', fontWeight: 600 }}>
                            Đã đẩy sang cho {toPlayer.name}
                          </div>
                        )}
                      </div>
                    </div>
                    <span className={`badge ${meta.badgeClass}`}>
                      <Icon size={11} />
                      {meta.label}
                    </span>
                  </div>
                  <p style={{ fontSize: 14, color: 'var(--ink-900)' }}>{entry.bag.text}</p>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Pass Dare Modal */}
      <Modal
        open={passModalOpen}
        onClose={() => setPassModalOpen(false)}
        title="Chọn người nhận thử thách"
      >
        <div className="stack">
          <p className="field-hint">
            Thử thách: <strong>“{myBag?.text}”</strong>
          </p>
          <div className="stack-sm">
            {otherPlayers.map((p) => (
              <button
                key={p.id}
                type="button"
                className="payout-row"
                style={{ width: '100%' }}
                onClick={() => handlePass(p.id)}
                disabled={passing}
              >
                <div className="row" style={{ gap: 10 }}>
                  <ZodiacBadge avatar={p.avatar} size={36} />
                  <span style={{ fontWeight: 700 }}>{p.name}</span>
                </div>
                <span className="badge badge-crimson">Đẩy cho người này</span>
              </button>
            ))}
          </div>
        </div>
      </Modal>
    </div>
  );
};
