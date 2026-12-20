import React, { useEffect, useRef, useState } from 'react';
import {
  Coins,
  Heart,
  Activity,
  Lightbulb,
  Lock,
  Sparkles,
  Crown,
  ChevronDown,
  Share2,
  Download,
  Clover,
  Eye,
} from 'lucide-react';
import type { Fortune, FortuneRank, PlayerPublic, ZodiacId } from '../types/api.ts';
import { slugifyFilename } from '../utils/format.ts';
import { drawFortuneStoryCard } from '../utils/storyCard.ts';
import { ZodiacBadge } from './ZodiacBadge.tsx';
import { Modal } from './Modal.tsx';

interface FortuneSlipProps {
  fortune: Fortune;
  player?: PlayerPublic;
  compact?: boolean;
  summary?: boolean;
  lockedBadge?: boolean;
  allowShare?: boolean;
  shareOwnerName?: string;
  shareOwnerAvatar?: ZodiacId;
  onExpand?: () => void;
  onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

function getRelationBadgeClass(relation: string): string {
  const norm = relation.toLowerCase();
  if (norm.includes('tam hợp') || norm.includes('lục hợp')) return 'badge-jade';
  if (norm.includes('bình hoà') || norm.includes('bình hòa')) return 'badge-gold';
  return 'badge-crimson';
}

function getRankStyle(rank: FortuneRank): React.CSSProperties {
  if (rank === 'Thượng thượng') {
    return {
      background: 'linear-gradient(135deg, #F9E395 0%, #DFA229 100%)',
      color: '#4E0E10',
      border: '1.5px solid #9B6B0D',
      boxShadow: '0 4px 14px rgba(206, 152, 40, 0.38)',
    };
  }
  if (rank === 'Trung cát') {
    return {
      background: 'var(--jade-100)',
      color: 'var(--jade-700)',
      border: '1px solid rgba(28, 120, 89, 0.32)',
    };
  }
  return {
    background: 'linear-gradient(135deg, #C8282B 0%, #8C1518 100%)',
    color: '#FFF6DF',
    border: '1px solid rgba(243, 215, 128, 0.65)',
  };
}

export const FortuneSlip: React.FC<FortuneSlipProps> = ({
  fortune,
  player,
  compact = false,
  summary = false,
  lockedBadge = false,
  allowShare = false,
  shareOwnerName,
  shareOwnerAvatar,
  onExpand,
  onToast,
}) => {
  const stats = [
    { key: 'money', label: 'Tiền', val: fortune.stats.money, icon: Coins },
    { key: 'love', label: 'Tình', val: fortune.stats.love, icon: Heart },
    { key: 'health', label: 'Sức khỏe', val: fortune.stats.health, icon: Activity },
  ] as const;

  const sections = fortune.reading?.sections ?? [];
  const lucky = fortune.reading?.lucky;
  const reading = fortune.yearReading;

  // Accordion state — first section open by default for mobile readability
  const [openKey, setOpenKey] = useState<string | null>(sections[0]?.key ?? null);

  // Share card preview modal
  const [shareOpen, setShareOpen] = useState(false);
  const [rendering, setRendering] = useState(false);
  const shareCanvasRef = useRef<HTMLCanvasElement>(null);

  const ownerName = shareOwnerName ?? player?.name ?? 'Bạn';
  const ownerAvatar: ZodiacId = shareOwnerAvatar ?? player?.avatar ?? 'thin';

  useEffect(() => {
    if (!shareOpen || !shareCanvasRef.current) return;
    setRendering(true);
    drawFortuneStoryCard(shareCanvasRef.current, {
      playerName: ownerName,
      avatar: ownerAvatar,
      fortune,
    }).finally(() => setRendering(false));
  }, [shareOpen, ownerName, ownerAvatar, fortune]);

  const handleDownloadCard = () => {
    const canvas = shareCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `que-${slugifyFilename(ownerName, '2027')}-${slugifyFilename(fortune.name, 'tet')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onToast?.('Đã lưu ảnh quẻ khổ story 1080×1920!', 'success');
  };

  const handleNativeShare = async () => {
    const canvas = shareCanvasRef.current;
    if (!canvas) return;
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && typeof navigator.share === 'function') {
        const file = new File([blob], 'que-tet-2027.png', { type: 'image/png' });
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `${fortune.name} — ${ownerName}`,
            text: `${fortune.name}\n${fortune.poem}`,
            files: [file],
          });
          return;
        }
      }
      handleDownloadCard();
    } catch {
      // user cancelled share sheet
    }
  };

  return (
    <article
      className="fortune-slip anim-unfurl"
      style={{ padding: compact || summary ? '13px 12px' : '15px 13px' }}
    >
      <div className="stack-sm">
        {/* Header row */}
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
          {player ? (
            <div className="row" style={{ gap: 8, minWidth: 0 }}>
              <ZodiacBadge avatar={player.avatar} size={compact || summary ? 34 : 38} ring />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: compact || summary ? 13.5 : 14.5,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {player.name}
                </div>
                <div style={{ fontSize: 11, color: 'var(--ink-500)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Thẻ xăm {fortune.id.toUpperCase()}
                </div>
              </div>
            </div>
          ) : (
            <span className="fortune-stamp anim-stamp">Quẻ #{fortune.id.toUpperCase()}</span>
          )}

          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {fortune.rank && (
              <span
                className="badge"
                style={{
                  ...getRankStyle(fortune.rank),
                  fontSize: summary || compact ? 11 : 12,
                  padding: summary || compact ? '3px 9px' : '4px 11px',
                }}
              >
                {fortune.rank === 'Thượng thượng' && <Crown size={12} />}
                {fortune.rank}
              </span>
            )}
            {lockedBadge && (
              <span className="badge badge-crimson anim-stamp" title="Mỗi người chỉ rút 1 quẻ cố định">
                <Lock size={11} />
                Đã khóa
              </span>
            )}
          </div>
        </div>

        {/* Fortune name */}
        <h3
          style={{
            fontSize: summary || compact ? 19 : 24,
            color: 'var(--crimson-800)',
            marginTop: 4,
            textAlign: player ? 'left' : 'center',
          }}
        >
          {fortune.name}
        </h3>

        {/* 2-line lục bát poem */}
        {fortune.poem && (
          <p
            style={{
              whiteSpace: 'pre-line',
              fontFamily: 'var(--font-display)',
              fontStyle: 'italic',
              fontWeight: 600,
              fontSize: summary || compact ? 13.5 : 15.5,
              lineHeight: 1.55,
              color: 'var(--gold-800)',
              textAlign: player ? 'left' : 'center',
              padding: summary || compact ? '6px 10px' : '9px 14px',
              borderLeft: player ? '2.5px solid var(--gold-500)' : 'none',
              borderRadius: player ? 4 : 12,
              background: 'rgba(246, 229, 184, 0.36)',
            }}
          >
            {fortune.poem}
          </p>
        )}

        {/* Verdict (full mode only) */}
        {!summary && (
          <p
            style={{
              fontSize: compact ? 13 : 14.5,
              color: 'var(--ink-900)',
              lineHeight: 1.5,
              textAlign: player ? 'left' : 'center',
            }}
          >
            {fortune.verdict}
          </p>
        )}

        {/* 3 stat bars */}
        <div className="stack-sm" style={{ marginTop: 4 }}>
          {stats.map(({ key, label, val, icon: Icon }, i) => (
            <div className="stat-row" key={key}>
              <span className="stat-label" style={{ fontSize: summary || compact ? 12 : 13 }}>
                <Icon size={13} />
                {label}
              </span>
              <div className="stat-track" aria-label={`${label}: ${val} trên 5`}>
                <div
                  className={`stat-fill ${key}`}
                  style={{
                    width: `${Math.max(10, Math.min(100, (val / 5) * 100))}%`,
                    animationDelay: `${160 + i * 110}ms`,
                  }}
                />
              </div>
              <span className="tabular" style={{ fontWeight: 700, fontSize: 12.5, textAlign: 'right', color: 'var(--ink-700)' }}>
                {val}/5
              </span>
            </div>
          ))}
        </div>

        {/* Summary mode compact footer */}
        {summary ? (
          <div className="stack-sm" style={{ marginTop: 6 }}>
            {reading && (
              <div className="row-wrap" style={{ gap: 5 }}>
                <span className="badge badge-gold" style={{ fontSize: 10.5 }}>{reading.canChi}</span>
                <span className={`badge ${getRelationBadgeClass(reading.relation)}`} style={{ fontSize: 10.5 }}>
                  {reading.relation}
                </span>
              </div>
            )}
            {onExpand && (
              <button
                type="button"
                className="btn btn-secondary btn-sm btn-block"
                onClick={onExpand}
                style={{ marginTop: 2 }}
              >
                <Eye size={14} />
                Xem thêm
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Year reading block */}
            {reading && (
              <div
                className="card-soft stack-sm"
                style={{
                  marginTop: 4,
                  padding: compact ? '9px 11px' : '11px 13px',
                  borderColor: 'var(--border-gold)',
                  background: 'linear-gradient(135deg, rgba(255, 250, 234, 0.9), rgba(247, 232, 192, 0.6))',
                }}
              >
                <div className="row-wrap" style={{ gap: 6 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: compact ? 11 : 11.5,
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'var(--crimson-800)',
                    }}
                  >
                    <Sparkles size={12} />
                    Luận tuổi 2027
                  </span>
                  <span className="badge badge-gold" style={{ fontSize: 11 }}>{reading.canChi}</span>
                  <span className="badge badge-neutral" style={{ fontSize: 11 }}>{reading.menh}</span>
                  <span className={`badge ${getRelationBadgeClass(reading.relation)}`} style={{ fontSize: 11 }}>
                    {reading.relation}
                  </span>
                </div>
                <p style={{ fontSize: compact ? 12.5 : 13.5, color: 'var(--ink-700)', lineHeight: 1.45 }}>
                  {reading.text}
                </p>
              </div>
            )}

            {/* 5 Reading Sections Accordion (server order + server title!) */}
            {sections.length > 0 && (
              <div className="stack-sm" style={{ marginTop: 6 }}>
                <div className="row-between" style={{ padding: '0 2px', gap: 4 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      letterSpacing: '0.07em',
                      color: 'var(--crimson-800)',
                    }}
                  >
                    Luận giải
                  </span>
                  {fortune.reading && (
                    <span className="badge badge-gold tabular" style={{ fontSize: 10.5 }}>
                      Chủ đạo {fortune.reading.lifePath} · Năm {fortune.reading.personalYear}
                    </span>
                  )}
                </div>

                {sections.map((sec) => {
                  const isOpen = openKey === sec.key;
                  return (
                    <div
                      key={sec.key}
                      style={{
                        borderRadius: 'var(--radius-md)',
                        border: `1px solid ${isOpen ? 'var(--gold-500)' : 'var(--border-subtle)'}`,
                        background: isOpen ? 'rgba(255, 253, 247, 0.96)' : 'rgba(253, 245, 222, 0.45)',
                        overflow: 'hidden',
                        transition: 'border-color 0.2s ease, background 0.2s ease',
                      }}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenKey(isOpen ? null : sec.key)}
                        style={{
                          width: '100%',
                          padding: '10px 13px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          fontWeight: 700,
                          fontSize: 13.5,
                          color: isOpen ? 'var(--crimson-800)' : 'var(--ink-900)',
                          textAlign: 'left',
                        }}
                      >
                        <span>{sec.title}</span>
                        <ChevronDown
                          size={16}
                          style={{
                            flexShrink: 0,
                            color: 'var(--gold-700)',
                            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.22s ease',
                          }}
                        />
                      </button>
                      {isOpen && (
                        <div
                          style={{
                            padding: '0 13px 12px',
                            fontSize: 13.5,
                            lineHeight: 1.52,
                            color: 'var(--ink-700)',
                          }}
                        >
                          {sec.text}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Lucky 2027 block */}
            {lucky && (
              <div
                className="card-soft stack-sm"
                style={{
                  marginTop: 6,
                  padding: '12px 13px',
                  background: 'linear-gradient(135deg, #fff9de, #f7e4a8)',
                  border: '1.5px solid var(--gold-500)',
                }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 11.5,
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: 'var(--crimson-800)',
                  }}
                >
                  <Clover size={13} />
                  Vận may 2027
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '8px 12px',
                    fontSize: 12.5,
                  }}
                >
                  <div>
                    <div className="field-hint" style={{ fontSize: 11 }}>Màu hợp</div>
                    <div style={{ fontWeight: 700, color: 'var(--ink-900)' }}>
                      {lucky.colors.join(', ')}
                    </div>
                  </div>
                  <div>
                    <div className="field-hint" style={{ fontSize: 11 }}>Số may mắn</div>
                    <div className="tabular" style={{ fontWeight: 700, color: 'var(--ink-900)' }}>
                      {lucky.numbers.join(' · ')}
                    </div>
                  </div>
                  <div>
                    <div className="field-hint" style={{ fontSize: 11 }}>Tuổi quý nhân</div>
                    <div style={{ fontWeight: 700, color: 'var(--ink-900)' }}>
                      {lucky.friends.join(', ')}
                    </div>
                  </div>
                  <div>
                    <div className="field-hint" style={{ fontSize: 11 }}>Tháng đỏ (âm lịch)</div>
                    <div style={{ fontWeight: 700, color: 'var(--jade-700)' }}>
                      Tháng {lucky.goodMonths.join(', ')}
                    </div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div className="field-hint" style={{ fontSize: 11 }}>Tháng nên chậm lại (âm lịch)</div>
                    <div style={{ fontWeight: 700, color: 'var(--crimson-800)' }}>
                      Tháng {lucky.carefulMonth} âm lịch
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Advice block */}
            <div
              className="card-soft"
              style={{
                marginTop: 4,
                padding: compact ? '9px 11px' : '11px 13px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
              }}
            >
              <Lightbulb size={15} style={{ flexShrink: 0, marginTop: 2, color: 'var(--gold-700)' }} />
              <p style={{ fontSize: compact ? 12.5 : 13.5, color: 'var(--ink-700)', fontStyle: 'italic' }}>
                {fortune.advice}
              </p>
            </div>

            {/* Share fortune ("Khoe quẻ") button */}
            {allowShare && (
              <button
                type="button"
                className="btn btn-gold btn-block"
                style={{ marginTop: 6 }}
                onClick={() => setShareOpen(true)}
              >
                <Share2 size={15} />
                Khoe quẻ
              </button>
            )}
          </>
        )}
      </div>

      {/* Story Card Preview Modal */}
      {allowShare && (
        <Modal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title="Khoe quẻ đầu xuân 2027"
        >
          <div className="stack">
            <div className="story-preview-frame" style={{ maxWidth: 290 }}>
              <canvas ref={shareCanvasRef} aria-label={`Ảnh quẻ ${fortune.name}`} />
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={handleDownloadCard}
              disabled={rendering}
            >
              <Download size={16} />
              Lưu ảnh quẻ (PNG)
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-block"
              onClick={handleNativeShare}
              disabled={rendering}
            >
              <Share2 size={16} />
              Chia sẻ nhanh
            </button>
          </div>
        </Modal>
      )}
    </article>
  );
};
