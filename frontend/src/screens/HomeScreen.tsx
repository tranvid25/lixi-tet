import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { ScrollText, Users, ArrowRight, RotateCcw, AlertCircle, Vote, Gift, Image as ImageIcon, Calendar } from 'lucide-react';
import { api } from '../api/client.ts';
import type { JoinRoomResponse, RoomPreview } from '../types/api.ts';
import { isValidBirthDate, normalizeRoomCode } from '../utils/format.ts';
import { getPlayerNamePref, setPlayerNamePref, type SavedFortune } from '../utils/storage.ts';
import { LanternSvg, XamCylinderSvg } from '../components/TetDecor.tsx';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';
import { Modal } from '../components/Modal.tsx';
import { FortuneSlip } from '../components/FortuneSlip.tsx';

const XamCylinder3D = React.lazy(() =>
  import('../components/XamCylinder3D.tsx').then((m) => ({ default: m.XamCylinder3D }))
);

const CURRENT_YEAR = new Date().getFullYear();
const BIRTH_YEARS = Array.from({ length: CURRENT_YEAR - 1900 + 1 }, (_, i) => CURRENT_YEAR - i);
const BIRTH_MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const BIRTH_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

function pad2(n: string): string {
  return n.padStart(2, '0');
}

interface HomeScreenProps {
  initialRoomCode: string | null;
  lastRoomCode: string | null;
  savedFortune: SavedFortune | null;
  onEnterRoom: (res: JoinRoomResponse) => void;
  onResumeRoom: (code: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  initialRoomCode,
  lastRoomCode,
  savedFortune,
  onEnterRoom,
  onResumeRoom,
  onToast,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [roomName, setRoomName] = useState('Nhà mình Tết 2027');
  const [roomCode, setRoomCode] = useState(initialRoomCode ?? '');
  const [playerName, setPlayerName] = useState(() => getPlayerNamePref());
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [previewErr, setPreviewErr] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showSavedFortune, setShowSavedFortune] = useState(false);

  useEffect(() => {
    if (initialRoomCode) {
      setTab('join');
      setRoomCode(initialRoomCode);
    }
  }, [initialRoomCode]);

  useEffect(() => {
    const clean = normalizeRoomCode(roomCode);
    if (tab !== 'join' || clean.length !== 6) {
      setPreview(null);
      setPreviewErr(null);
      return;
    }
    let cancelled = false;
    setLoadingPreview(true);
    setPreviewErr(null);
    api
      .previewRoom(clean)
      .then((res) => {
        if (!cancelled) setPreview(res);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setPreview(null);
          setPreviewErr(err instanceof Error ? err.message : 'Không tìm thấy phòng.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roomCode, tab]);

  const maxDaysInMonth = useMemo(() => {
    const m = Number(birthMonth);
    const y = Number(birthYear) || 2000;
    if (!m) return 31;
    return new Date(y, m, 0).getDate();
  }, [birthMonth, birthYear]);

  const birthDateValue =
    birthYear && birthMonth && birthDay
      ? `${birthYear}-${pad2(birthMonth)}-${pad2(birthDay)}`
      : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanPlayer = playerName.trim();
    if (!cleanPlayer) {
      setError('Bạn nhập tên hiển thị nhé.');
      return;
    }
    if (cleanPlayer.length > 24) {
      setError('Tên tối đa 24 ký tự.');
      return;
    }
    if (!birthDateValue) {
      setError('Bạn chọn đủ ngày, tháng, năm sinh nhé.');
      return;
    }
    if (!isValidBirthDate(birthDateValue)) {
      setError('Ngày sinh không hợp lệ (từ năm 1900 tới hôm nay).');
      return;
    }

    // iPhone chỉ cho xin quyền cảm biến ngay trong cú chạm, nên xin ở đây để vào phòng là lắc được
    const motion = window.DeviceMotionEvent as unknown as
      | { requestPermission?: () => Promise<string> }
      | undefined;
    motion?.requestPermission?.().catch(() => {});

    setSubmitting(true);
    try {
      setPlayerNamePref(cleanPlayer);
      if (tab === 'create') {
        const cleanRoom = roomName.trim();
        if (!cleanRoom) {
          setError('Đặt tên phòng để cả nhà nhận ra nhé.');
          setSubmitting(false);
          return;
        }
        const res = await api.createRoom(cleanRoom, cleanPlayer, birthDateValue);
        onToast('Tạo phòng thành công! Gửi link cho cả nhà nhé.', 'success');
        onEnterRoom(res);
      } else {
        const cleanCode = normalizeRoomCode(roomCode);
        if (cleanCode.length !== 6) {
          setError('Mã phòng gồm đúng 6 ký tự.');
          setSubmitting(false);
          return;
        }
        const res = await api.joinRoom(cleanCode, cleanPlayer, birthDateValue);
        onToast(`Đã vào phòng ${res.room.name}!`, 'success');
        onEnterRoom(res);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra, thử lại nhé.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="app-main home-main">
      <div className="stack-lg">
        {/* Hero */}
        <header className="section-heading anim-fade-up" style={{ gap: 8 }}>
          <span className="section-eyebrow">
            Đầu Xuân Đinh Mùi · 2027
          </span>
          <h1
            style={{
              fontSize: 'clamp(32px, 8.2vw, 48px)',
              color: 'var(--crimson-900)',
              fontWeight: 800,
              lineHeight: 1.06,
              textShadow: '0 2px 0 rgba(255,252,240,0.9), 0 8px 24px rgba(159,26,31,0.12)',
            }}
          >
            Xin xăm cả nhà
          </h1>
          <p className="section-sub">Rút quẻ · Bình chọn · Lì xì</p>
          <div className="hero-stage" style={{ width: '100%' }}>
            <div className="hero-halo" aria-hidden="true" />
            <div className="hero-glow" aria-hidden="true" />
            <div className="hero-lantern left anim-lantern-left">
              <LanternSvg size={38} />
            </div>
            <div style={{ position: 'relative', zIndex: 3 }}>
              <Suspense fallback={<XamCylinderSvg size={128} />}>
                <XamCylinder3D size={162} />
              </Suspense>
            </div>
            <div className="hero-lantern right anim-lantern-right">
              <LanternSvg size={38} />
            </div>
          </div>
        </header>

        {/* Resume previous room */}
        {lastRoomCode && !initialRoomCode && (
          <button
            type="button"
            className="card-soft row-between"
            style={{ width: '100%', textAlign: 'left', border: '1px solid var(--border-gold)' }}
            onClick={() => onResumeRoom(lastRoomCode)}
          >
            <div className="row" style={{ gap: 10 }}>
              <RotateCcw size={18} style={{ color: 'var(--crimson-700)', flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>Vào lại phòng gần đây</div>
                <div className="field-hint">
                  Mã phòng: <strong className="mono">{lastRoomCode}</strong>
                </div>
              </div>
            </div>
            <ArrowRight size={18} style={{ color: 'var(--gold-700)' }} />
          </button>
        )}

        {/* Saved fortune keepsake (survives after 5-min empty room deletion) */}
        {savedFortune && !initialRoomCode && (
          <button
            type="button"
            className="card-soft row-between"
            style={{ width: '100%', textAlign: 'left', border: '1px solid var(--border-gold)' }}
            onClick={() => setShowSavedFortune(true)}
          >
            <div className="row" style={{ gap: 10, minWidth: 0 }}>
              <ZodiacBadge avatar={savedFortune.avatar} size={36} ring />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  Quẻ gần nhất: {savedFortune.fortune.name}
                </div>
                <div className="field-hint" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {savedFortune.playerName} · {savedFortune.roomName}
                </div>
              </div>
            </div>
            <ArrowRight size={18} style={{ color: 'var(--gold-700)', flexShrink: 0 }} />
          </button>
        )}

        {/* Main Form Card */}
        <section className="card card-ornate corner-frame anim-fade-up stagger-1">
          <form onSubmit={handleSubmit} className="stack">
            <div className="tabs" role="tablist" aria-label="Tạo hoặc vào phòng">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'create'}
                className={`tab-btn ${tab === 'create' ? 'active' : ''}`}
                onClick={() => {
                  setTab('create');
                  setError(null);
                }}
              >
                Tạo phòng mới
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'join'}
                className={`tab-btn ${tab === 'join' ? 'active' : ''}`}
                onClick={() => {
                  setTab('join');
                  setError(null);
                }}
              >
                Vào bằng mã
              </button>
            </div>

            {tab === 'create' ? (
              <div className="field">
                <label htmlFor="room-name" className="field-label">
                  <span>Tên phòng</span>
                  <span className="field-hint">{roomName.length}/60</span>
                </label>
                <input
                  id="room-name"
                  className="input"
                  value={roomName}
                  maxLength={60}
                  onChange={(e) => setRoomName(e.target.value)}
                  placeholder="Ví dụ: Nhà ngoại 2027, Hội bạn cấp 3..."
                  autoComplete="off"
                />
              </div>
            ) : (
              <div className="stack-sm">
                <div className="field">
                  <label htmlFor="room-code" className="field-label">
                    <span>Mã phòng (6 ký tự)</span>
                  </label>
                  <input
                    id="room-code"
                    className="input input-code"
                    value={roomCode}
                    maxLength={6}
                    onChange={(e) => setRoomCode(normalizeRoomCode(e.target.value))}
                    placeholder="K7MP2X"
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>

                {loadingPreview && (
                  <p className="field-hint" style={{ textAlign: 'center' }}>
                    Đang tìm phòng…
                  </p>
                )}

                {preview && (
                  <div className={`banner ${preview.joinable ? 'banner-jade' : 'banner-crimson'}`}>
                    <Users size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <div>
                      <strong>{preview.name}</strong> · Hiện có {preview.playerCount} người trong phòng
                      {!preview.joinable && ' (Phòng đã kết thúc)'}
                    </div>
                  </div>
                )}

                {previewErr && (
                  <div className="banner banner-crimson">
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{previewErr}</span>
                  </div>
                )}
              </div>
            )}

            <div className="field">
              <label htmlFor="player-name" className="field-label">
                <span>Tên của bạn</span>
                <span className="field-hint">{playerName.length}/24</span>
              </label>
              <input
                id="player-name"
                className="input"
                value={playerName}
                maxLength={24}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Ví dụ: Bé Na, Mẹ, Anh Hai..."
                autoComplete="nickname"
              />
            </div>

            <div className="field">
              <div className="field-label">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Calendar size={14} style={{ color: 'var(--crimson-700)' }} />
                  Ngày sinh dương lịch
                </span>
                <span className="field-hint">Bắt buộc</span>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1.14fr 1.28fr',
                  gap: 6,
                }}
              >
                <select
                  aria-label="Ngày sinh"
                  className="input"
                  style={{ padding: '9px 6px', minHeight: 44 }}
                  value={birthDay}
                  onChange={(e) => setBirthDay(e.target.value)}
                  required
                >
                  <option value="">Ngày</option>
                  {BIRTH_DAYS.filter((d) => d <= maxDaysInMonth).map((d) => (
                    <option key={d} value={String(d)}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Tháng sinh"
                  className="input"
                  style={{ padding: '9px 6px', minHeight: 44 }}
                  value={birthMonth}
                  onChange={(e) => {
                    const nextM = e.target.value;
                    setBirthMonth(nextM);
                    const limit = nextM ? new Date(Number(birthYear) || 2000, Number(nextM), 0).getDate() : 31;
                    if (birthDay && Number(birthDay) > limit) setBirthDay(String(limit));
                  }}
                  required
                >
                  <option value="">Tháng</option>
                  {BIRTH_MONTHS.map((m) => (
                    <option key={m} value={String(m)}>
                      T{m}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Năm sinh"
                  className="input tabular"
                  style={{ padding: '9px 6px', minHeight: 44 }}
                  value={birthYear}
                  onChange={(e) => {
                    const nextY = e.target.value;
                    setBirthYear(nextY);
                    if (birthMonth && birthDay) {
                      const limit = new Date(Number(nextY) || 2000, Number(birthMonth), 0).getDate();
                      if (Number(birthDay) > limit) setBirthDay(String(limit));
                    }
                  }}
                  required
                >
                  <option value="">Năm</option>
                  {BIRTH_YEARS.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <span className="field-hint">Tự tính con giáp & luận tuổi 2027</span>
            </div>

            {error && (
              <div className="banner banner-crimson" role="alert">
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-lg btn-block"
              disabled={submitting || (tab === 'join' && preview !== null && !preview.joinable)}
            >
              {submitting
                ? 'Đang mở…'
                : tab === 'create'
                ? 'Tạo phòng'
                : 'Vào phòng'}
              <ArrowRight size={17} />
            </button>
          </form>
        </section>

        {/* Compact feature strip */}
        <div className="row-wrap anim-fade-up stagger-2" style={{ justifyContent: 'center', gap: 6 }}>
          {[
            { label: 'Lật quẻ 3D', icon: ScrollText },
            { label: 'Vote ẩn danh', icon: Vote },
            { label: 'Lì xì 2 kiểu', icon: Gift },
            { label: 'Thiệp story', icon: ImageIcon },
          ].map(({ label, icon: Icon }) => (
            <span key={label} className="badge badge-gold" style={{ padding: '5px 10px' }}>
              <Icon size={12} />
              {label}
            </span>
          ))}
        </div>

        <p style={{ textAlign: 'center', fontSize: 11.5, color: 'var(--ink-400)' }}>
          Không giữ tiền thật
        </p>
      </div>

      {savedFortune && (
        <Modal
          open={showSavedFortune}
          onClose={() => setShowSavedFortune(false)}
          title={`Quẻ gần nhất · ${savedFortune.roomName}`}
        >
          <FortuneSlip
            fortune={savedFortune.fortune}
            lockedBadge
            allowShare
            shareOwnerName={savedFortune.playerName}
            shareOwnerAvatar={savedFortune.avatar}
            onToast={onToast}
          />
        </Modal>
      )}
    </main>
  );
};
