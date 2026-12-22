import React, { Suspense, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crown,
  Copy,
  Link2,
  ScrollText,
  Smartphone,
  Eye,
} from 'lucide-react';
import type { RoomState } from '../types/api.ts';
import { buildInviteLink, buildInviteMessage } from '../utils/format.ts';
import { copyToClipboard } from '../utils/image.ts';
import { playRevealSound, playShakeSound } from '../utils/sound.ts';
import { XamCylinderSvg } from '../components/TetDecor.tsx';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { Modal } from '../components/Modal.tsx';

const XamCylinder3D = React.lazy(() =>
  import('../components/XamCylinder3D.tsx').then((m) => ({ default: m.XamCylinder3D }))
);

interface LobbyScreenProps {
  room: RoomState;
  onDrawFortune: () => Promise<void>;
  onReveal: (force: boolean) => Promise<void>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onCelebrate: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  room,
  onDrawFortune,
  onReveal,
  onToast,
  onCelebrate,
}) => {
  const [shaking, setShaking] = useState(false);
  const [drawing, setDrawing] = useState(false);
  // thẻ xăm đang bay lên khỏi ống: giữ màn rút quẻ thêm một chút trước khi hiện thẻ niêm phong
  const [flying, setFlying] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [showForceModal, setShowForceModal] = useState(false);
  // true khi máy đã thật sự gửi dữ liệu cảm biến (Android: ngay khi vào; iPhone: sau khi cho phép)
  const [motionLive, setMotionLive] = useState(false);
  const canAskMotion =
    typeof window !== 'undefined' &&
    'DeviceMotionEvent' in window &&
    typeof (DeviceMotionEvent as { requestPermission?: unknown }).requestPermission === 'function';
  const [motionDenied, setMotionDenied] = useState(false);
  const drawBusyRef = useRef(false);

  const drawnCount = room.players.filter((p) => p.hasDrawn).length;
  const totalCount = room.players.length;
  const missingPlayers = room.players.filter((p) => !p.hasDrawn);
  const hasMyFortune = Boolean(room.players.find((p) => p.id === room.me.playerId)?.hasDrawn);

  // Separate user action strictly for granting motion permission — never draws a fortune
  const handleEnableShake = async () => {
    const DME = DeviceMotionEvent as typeof DeviceMotionEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    try {
      const state = await DME.requestPermission?.();
      if (state === 'granted') {
        onToast('Đã bật lắc điện thoại! Giờ bạn có thể lắc máy để rút quẻ.', 'success');
      } else {
        setMotionDenied(true);
      }
    } catch {
      setMotionDenied(true);
    }
  };

  const handleShakeDraw = async () => {
    if (drawBusyRef.current || hasMyFortune) return;
    drawBusyRef.current = true;
    setShaking(true);
    setDrawing(true);

    // Light haptic vibration & bamboo shake sound on mobile
    playShakeSound();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([40, 60, 40]);
    }

    await new Promise((resolve) => window.setTimeout(resolve, 1150));

    setShaking(false);
    setFlying(true);
    try {
      await onDrawFortune();
      playRevealSound();
      onCelebrate();
      onToast('Bạn đã rút được quẻ đầu năm! Chờ cả phòng cùng lật nhé.', 'success');
      await new Promise((resolve) => window.setTimeout(resolve, 1250));
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Chưa rút được quẻ.', 'error');
    } finally {
      setShaking(false);
      setFlying(false);
      setDrawing(false);
      drawBusyRef.current = false;
    }
  };

  // Luôn nghe cảm biến khi chưa rút: không xin quyền, máy nào được phép thì lắc là ăn ngay
  useEffect(() => {
    if (hasMyFortune) return;
    let lastTrigger = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (acc?.x == null) return;
      setMotionLive(true);
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      if (mag > 22 && Date.now() - lastTrigger > 2500) {
        lastTrigger = Date.now();
        void handleShakeDraw();
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [hasMyFortune]);

  const handleCopyInvite = async () => {
    const link = buildInviteLink(room.code);
    const ok = await copyToClipboard(link);
    onToast(ok ? 'Đã copy link mời vào phòng!' : link, ok ? 'success' : 'info');
  };

  const handleCopyInviteMsg = async () => {
    const msg = buildInviteMessage(room.name, room.code);
    const ok = await copyToClipboard(msg);
    onToast(ok ? 'Đã copy tin nhắn mời gửi vào Zalo/Messenger!' : msg, ok ? 'success' : 'info');
  };

  const handleCopyCode = async () => {
    const ok = await copyToClipboard(room.code);
    onToast(ok ? `Đã copy mã phòng ${room.code}` : room.code, ok ? 'success' : 'info');
  };

  const handleRevealClick = async (force = false) => {
    if (missingPlayers.length > 0 && !force) {
      setShowForceModal(true);
      return;
    }
    setRevealing(true);
    try {
      await onReveal(force);
      setShowForceModal(false);
      onCelebrate();
    } catch (err: unknown) {
      onToast(err instanceof Error ? err.message : 'Không thể lật quẻ.', 'error');
    } finally {
      setRevealing(false);
    }
  };

  return (
    <main className="app-main">
      <div className="stack-lg anim-fade-up">
        {/* Invite Card */}
        <section className="card card-crimson">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.14em', color: 'var(--gold-300)', fontWeight: 700 }}>
                Mã phòng gửi vào group
              </div>
              <div className="mono" style={{ fontSize: 28, fontWeight: 800, letterSpacing: '0.2em', color: '#FFF6DF', marginTop: 2 }}>
                {room.code}
              </div>
            </div>
            <div className="row-wrap" style={{ gap: 6 }}>
              <button type="button" className="btn btn-gold btn-sm" onClick={handleCopyInviteMsg}>
                <Copy size={14} />
                Copy lời mời
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: 'rgba(255,253,248,0.14)', color: '#FFF6DF', border: '1px solid rgba(238,208,124,0.45)' }}
                onClick={handleCopyInvite}
                title="Copy link mời"
                aria-label="Copy link mời"
              >
                <Link2 size={15} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                style={{ background: 'rgba(255,253,248,0.14)', color: '#FFF6DF', border: '1px solid rgba(238,208,124,0.45)' }}
                onClick={handleCopyCode}
                title="Copy mã phòng"
                aria-label="Copy mã phòng"
              >
                <Copy size={15} />
              </button>
            </div>
          </div>
          <div style={{ marginTop: 8, fontSize: 12.5, color: 'rgba(251, 243, 220, 0.88)' }}>
            Đã rút: <strong className="tabular">{drawnCount}/{totalCount}</strong>
          </div>
        </section>

        {/* Shaker / Personal Fortune */}
        {!hasMyFortune || flying ? (
          <section className="shaker-stage">
            <div className="section-heading" style={{ marginBottom: 4 }}>
              <span className="section-eyebrow">
                <ScrollText size={13} />
                Bước 1 · Rút quẻ đầu năm
              </span>
              <h2 className="section-title">Lắc ống xăm</h2>
              <p className="section-sub">
                {motionLive
                  ? 'Chạm hoặc lắc điện thoại'
                  : 'Chạm để rút 1 quẻ duy nhất'}
              </p>
            </div>

            <button
              type="button"
              className="shaker-hit"
              onClick={handleShakeDraw}
              disabled={drawing}
              aria-label="Lắc ống xăm để rút quẻ"
            >
              <div className="hero-halo" style={{ width: 250, height: 250 }} aria-hidden="true" />
              <div className="hero-glow" style={{ width: 200, height: 200 }} aria-hidden="true" />
              {!shaking && (
                <>
                  <span className="shaker-ripple" aria-hidden="true" />
                  <span className="shaker-ripple delay" aria-hidden="true" />
                </>
              )}
              {shaking && (
                <>
                  <span className="shake-spark" style={{ top: '26%', left: '34%', ['--sx' as string]: '-56px', ['--sy' as string]: '-48px' }} aria-hidden="true" />
                  <span className="shake-spark" style={{ top: '22%', right: '32%', animationDelay: '0.16s', ['--sx' as string]: '58px', ['--sy' as string]: '-52px' }} aria-hidden="true" />
                  <span className="shake-spark" style={{ top: '34%', left: '48%', animationDelay: '0.3s', ['--sx' as string]: '-18px', ['--sy' as string]: '-68px' }} aria-hidden="true" />
                  <span className="shake-spark" style={{ top: '30%', right: '42%', animationDelay: '0.42s', ['--sx' as string]: '36px', ['--sy' as string]: '-62px' }} aria-hidden="true" />
                </>
              )}
              <div style={{ position: 'relative', zIndex: 2 }}>
                <Suspense fallback={<XamCylinderSvg shaking={shaking} drawn={flying} size={192} />}>
                  <XamCylinder3D shaking={shaking} drawn={flying} size={222} />
                </Suspense>
              </div>
            </button>

            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={handleShakeDraw}
              disabled={drawing}
              style={{ marginTop: 4 }}
            >
              <Smartphone size={17} />
              {shaking ? 'Đang lắc…' : 'Lắc quẻ'}
            </button>

            {canAskMotion && !motionLive && !motionDenied && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleEnableShake}
                style={{ marginTop: 8 }}
              >
                <Smartphone size={14} />
                Bật lắc máy
              </button>
            )}
          </section>
        ) : (
          // Quẻ được niêm phong: máy chủ chưa gửi nội dung cho tới khi chủ phòng lật
          <section className="card card-crimson anim-pop-in" style={{ textAlign: 'center', padding: '28px 16px' }}>
            <div aria-hidden="true" style={{ fontSize: 56, lineHeight: 1.15, color: 'var(--gold-300)' }}>
              福
            </div>
            <h2 style={{ fontSize: 22, color: '#FFF6DF' }}>Đã rút quẻ</h2>
            <p style={{ fontSize: 13.5, color: 'rgba(251, 243, 220, 0.88)' }}>
              {room.me.isHost
                ? 'Quẻ đang niêm phong. Cả nhà rút xong thì bấm Lật quẻ.'
                : 'Quẻ đang niêm phong. Chủ phòng bấm Lật là hiện ra.'}
            </p>
          </section>
        )}

        {/* Player Roster */}
        <section className="card stack">
          <div className="row-between">
            <h2 style={{ fontSize: 19, color: 'var(--crimson-900)' }}>
              Người trong phòng ({totalCount})
            </h2>
            <span className={`badge ${missingPlayers.length === 0 ? 'badge-jade' : 'badge-gold'}`}>
              {missingPlayers.length === 0 ? 'Đã rút đủ!' : `Còn ${missingPlayers.length} người`}
            </span>
          </div>

          <div className="roster-grid">
            {room.players.map((p, idx) => {
              const isMe = p.id === room.me.playerId;
              return (
                <div
                  key={p.id}
                  className={`player-chip anim-pop-in ${isMe ? 'is-me' : ''} ${p.hasDrawn ? 'is-drawn' : ''}`}
                  style={{ animationDelay: `${Math.min(idx, 10) * 45}ms` }}
                >
                  <ZodiacBadge avatar={p.avatar} size={38} ring={p.isHost || isMe} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="player-chip-name">
                      {p.name}
                      {isMe ? ' (bạn)' : ''}
                    </div>
                    <div className="player-chip-sub">
                      {p.isHost && <Crown size={11} style={{ color: 'var(--gold-600)' }} />}
                      {p.hasDrawn ? (
                        <span style={{ color: 'var(--jade-700)', display: 'inline-flex', alignItems: 'center', gap: 3, fontWeight: 600 }}>
                          <CheckCircle2 size={11} />
                          Đã rút
                        </span>
                      ) : (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Clock size={11} />
                          Chưa rút
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Bottom Sticky Action Dock */}
      <div className="bottom-dock">
        <div className="bottom-dock-inner">
          {room.me.isHost ? (
            <button
              type="button"
              className="btn btn-primary btn-lg btn-block"
              onClick={() => handleRevealClick(false)}
              disabled={revealing}
            >
              <Eye size={17} />
              {revealing
                ? 'Đang lật…'
                : `Lật quẻ (${drawnCount}/${totalCount})`}
            </button>
          ) : (
            <div className="banner banner-gold" style={{ justifyContent: 'center', textAlign: 'center', padding: '9px 12px' }}>
              {hasMyFortune
                ? `Đã rút · Chờ lật quẻ (${drawnCount}/${totalCount})`
                : 'Lắc quẻ trước khi chủ phòng lật'}
            </div>
          )}
        </div>
      </div>

      {/* Force Reveal Confirmation Modal */}
      <Modal
        open={showForceModal}
        onClose={() => setShowForceModal(false)}
        title="Vẫn còn người chưa rút quẻ"
      >
        <div className="stack">
          <p style={{ color: 'var(--ink-700)', fontSize: 14.5 }}>
            Hiện còn <strong>{missingPlayers.length}</strong> người chưa kịp rút quẻ:{' '}
            {missingPlayers.map((p) => p.name).join(', ')}.
          </p>
          <p style={{ color: 'var(--ink-500)', fontSize: 13.5 }}>
            Nếu lật ngay bây giờ, những người vào sau hoặc chưa rút vẫn có thể rút bù và quẻ sẽ hiện ngay cho cả phòng.
          </p>
          <div className="grid-2">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowForceModal(false)}
            >
              Chờ thêm
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleRevealClick(true)}
              disabled={revealing}
            >
              Lật luôn
            </button>
          </div>
        </div>
      </Modal>
    </main>
  );
};
