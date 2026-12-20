import React, { useEffect, useRef, useState } from 'react';
import { Download, Copy, Share2, Sparkles, Home, Crown } from 'lucide-react';
import type { SummaryResponse } from '../types/api.ts';
import { drawSummaryStoryCard } from '../utils/storyCard.ts';
import { copyToClipboard } from '../utils/image.ts';
import { formatVnd, slugifyFilename } from '../utils/format.ts';
import { ZodiacBadge } from '../components/ZodiacBadge.tsx';

interface SummaryScreenProps {
  summary: SummaryResponse | null;
  loading: boolean;
  onBackHome: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const SummaryScreen: React.FC<SummaryScreenProps> = ({
  summary,
  loading,
  onBackHome,
  onToast,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [rendering, setRendering] = useState(false);

  useEffect(() => {
    if (!summary || !canvasRef.current) return;
    setRendering(true);
    drawSummaryStoryCard(canvasRef.current, summary).finally(() => setRendering(false));
  }, [summary]);

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !summary) return;
    const link = document.createElement('a');
    const safeName = slugifyFilename(summary.roomName);
    link.download = `xin-xam-${safeName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onToast('Đã lưu ảnh thiệp tổng kết khổ dọc!', 'success');
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !summary) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && typeof navigator.share === 'function') {
        const file = new File([blob], 'xin-xam-2027.png', { type: 'image/png' });
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Xin xăm cả nhà — ${summary.roomName}`,
            text: summary.shareText,
            files: [file],
          });
          return;
        }
      }
      handleDownload();
    } catch {
      // user cancelled share dialog
    }
  };

  const handleCopyText = async () => {
    if (!summary) return;
    const ok = await copyToClipboard(summary.shareText);
    onToast(ok ? 'Đã copy chữ tổng kết để gửi vào group!' : 'Không copy được.', ok ? 'success' : 'error');
  };

  if (loading || !summary) {
    return (
      <main className="app-main">
        <div className="card" style={{ textAlign: 'center', padding: 36 }}>
          <Sparkles size={28} style={{ color: 'var(--gold-600)', margin: '0 auto 10px' }} />
          <p style={{ fontWeight: 700, color: 'var(--crimson-900)' }}>Đang vẽ thiệp tổng kết Tết 2027…</p>
        </div>
      </main>
    );
  }

  const topWinner = summary.topBag
    ? summary.players.find((p) => p.id === summary.topBag?.playerId)
    : null;

  return (
    <main className="app-main">
      <div className="stack-lg anim-fade-up">
        <header className="section-heading">
          <span className="section-eyebrow">
            <Sparkles size={13} />
            Hoàn tất buổi chơi
          </span>
          <h1 className="section-title">Thiệp tổng kết khổ dọc</h1>
          <p className="section-sub">
            Tỉ lệ 9:16 (1080×1920) vừa khít Instagram Story / Zalo Story để khoe cả nhà!
          </p>
        </header>

        {/* Live Canvas Story Preview */}
        <div className="story-stage anim-pop-in">
          <div className="story-preview-frame">
            <canvas ref={canvasRef} aria-label={`Thiệp tổng kết ${summary.roomName}`} />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="stack-sm">
          <button
            type="button"
            className="btn btn-primary btn-lg btn-block"
            onClick={handleDownload}
            disabled={rendering}
          >
            <Download size={18} />
            Lưu ảnh thiệp (PNG)
          </button>

          <div className="grid-2">
            <button type="button" className="btn btn-gold" onClick={handleCopyText}>
              <Copy size={16} />
              Copy chữ gửi group
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleShare} disabled={rendering}>
              <Share2 size={16} />
              Chia sẻ nhanh
            </button>
          </div>
        </div>

        {/* Text summary card */}
        <section className="card stack">
          <div className="row-between">
            <h2 style={{ fontSize: 19, color: 'var(--crimson-900)' }}>Tổng kết nhanh</h2>
            <span className="badge badge-gold">{summary.players.length} thành viên</span>
          </div>

          {summary.topBag && topWinner && (
            <div className="payout-row top">
              <div className="row" style={{ gap: 10 }}>
                <ZodiacBadge avatar={topWinner.avatar} size={38} ring />
                <div>
                  <div className="row" style={{ gap: 5, fontSize: 11.5, fontWeight: 800, color: 'var(--gold-800)' }}>
                    <Crown size={12} /> BAO LÌ XÌ TO NHẤT
                  </div>
                  <div style={{ fontWeight: 800, color: 'var(--crimson-900)' }}>{topWinner.name}</div>
                </div>
              </div>
              <div className="tabular" style={{ fontWeight: 800, fontSize: 17, color: 'var(--crimson-800)' }}>
                {formatVnd(summary.topBag.amount)}
              </div>
            </div>
          )}

          <div className="stack-sm">
            {summary.players.map((p) => (
              <div key={p.id} className="payout-row" style={{ alignItems: 'flex-start' }}>
                <div className="row" style={{ gap: 10, minWidth: 0 }}>
                  <ZodiacBadge avatar={p.avatar} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{p.name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--gold-800)', fontWeight: 600 }}>
                      {p.fortuneName ?? 'Chưa rút quẻ'}
                    </div>
                    {p.titles.length > 0 && (
                      <div className="row-wrap" style={{ gap: 4, marginTop: 4 }}>
                        {p.titles.map((t) => (
                          <span key={t} className="badge badge-jade" style={{ fontSize: 11 }}>
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button type="button" className="btn btn-ghost btn-block" onClick={onBackHome}>
            <Home size={16} />
            Về trang chủ / Tạo phòng mới
          </button>
        </section>
      </div>
    </main>
  );
};
