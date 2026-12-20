import React, { Suspense, useEffect, useState } from 'react';
import { Sparkles, Users, ArrowRight, RotateCcw, AlertCircle, Vote, Gift, Image as ImageIcon } from 'lucide-react';
import { api, isMockActive } from '../api/client.ts';
import type { JoinRoomResponse, RoomPreview, ZodiacId } from '../types/api.ts';
import { normalizeRoomCode } from '../utils/format.ts';
import { getPlayerNamePref, setPlayerNamePref } from '../utils/storage.ts';
import { LanternSvg, XamCylinderSvg } from '../components/TetDecor.tsx';
import { ZodiacPicker } from '../components/ZodiacPicker.tsx';

const XamCylinder3D = React.lazy(() =>
  import('../components/XamCylinder3D.tsx').then((m) => ({ default: m.XamCylinder3D }))
);

interface HomeScreenProps {
  initialRoomCode: string | null;
  lastRoomCode: string | null;
  onEnterRoom: (res: JoinRoomResponse) => void;
  onResumeRoom: (code: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  initialRoomCode,
  lastRoomCode,
  onEnterRoom,
  onResumeRoom,
  onToast,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [roomName, setRoomName] = useState('Nhà mình Tết 2027');
  const [roomCode, setRoomCode] = useState(initialRoomCode ?? '');
  const [playerName, setPlayerName] = useState(() => getPlayerNamePref());
  const [avatar, setAvatar] = useState<ZodiacId>('thin');
  const [preview, setPreview] = useState<RoomPreview | null>(null);
  const [previewErr, setPreviewErr] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        const res = await api.createRoom(cleanRoom, cleanPlayer, avatar);
        onToast('Tạo phòng thành công! Gửi link cho cả nhà nhé.', 'success');
        onEnterRoom(res);
      } else {
        const cleanCode = normalizeRoomCode(roomCode);
        if (cleanCode.length !== 6) {
          setError('Mã phòng gồm đúng 6 ký tự.');
          setSubmitting(false);
          return;
        }
        const res = await api.joinRoom(cleanCode, cleanPlayer, avatar);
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
            <Sparkles size={13} />
            Đầu Xuân Đinh Mùi · 2027
          </span>
          <h1
            style={{
              fontSize: 'clamp(36px, 8.8vw, 52px)',
              color: 'var(--crimson-900)',
              fontWeight: 800,
              lineHeight: 1.06,
              textShadow: '0 2px 0 rgba(255,252,240,0.9), 0 8px 24px rgba(159,26,31,0.12)',
            }}
          >
            Xin xăm cả nhà
          </h1>
          <p className="section-sub">
            Lắc quẻ đầu năm, lật quẻ cùng lúc, bình chọn danh hiệu hài và mở lì xì vui nhộn ngay trên điện thoại.
          </p>
          <div className="hero-stage" style={{ width: '100%' }}>
            <div className="hero-halo" aria-hidden="true" />
            <div className="hero-glow" aria-hidden="true" />
            <div className="hero-lantern left anim-lantern-left">
              <LanternSvg size={44} />
            </div>
            <div style={{ position: 'relative', zIndex: 3 }}>
              <Suspense fallback={<XamCylinderSvg size={150} />}>
                <XamCylinder3D size={196} />
              </Suspense>
            </div>
            <div className="hero-lantern right anim-lantern-right">
              <LanternSvg size={44} />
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

            <ZodiacPicker
              value={avatar}
              onChange={setAvatar}
              takenAvatars={tab === 'join' ? preview?.takenAvatars ?? [] : []}
            />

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
                ? 'Đang mở cửa phòng…'
                : tab === 'create'
                ? 'Tạo phòng & lấy link mời'
                : 'Vào phòng chơi ngay'}
              <ArrowRight size={18} />
            </button>
          </form>
        </section>

        {/* Feature highlights */}
        <div className="grid-2 anim-fade-up stagger-2" style={{ gap: 10 }}>
          {[
            { title: 'Rút & lật cùng lúc', desc: 'Lắc ống xăm, cả phòng vỡ oà khi lật quẻ', icon: Sparkles },
            { title: 'Bình chọn ẩn danh', desc: '5 câu hỏi hài, trao danh hiệu đầu năm', icon: Vote },
            { title: 'Lì xì 2 chế độ', desc: 'Ghi sổ chia tiền thật hoặc thử thách vui', icon: Gift },
            { title: 'Thiệp story khổ dọc', desc: 'Lưu ảnh nét căng hoặc copy gửi group', icon: ImageIcon },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="feature-tile">
                <div className="feature-tile-icon">
                  <Icon size={17} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--crimson-800)' }}>
                    {item.title}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-500)', marginTop: 2, lineHeight: 1.38 }}>
                    {item.desc}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--ink-400)' }}>
          Không cần đăng ký · App không giữ hay chuyển tiền thật
          {isMockActive() && ' · Đang chạy chế độ Demo (mock)'}
        </p>
      </div>
    </main>
  );
};
