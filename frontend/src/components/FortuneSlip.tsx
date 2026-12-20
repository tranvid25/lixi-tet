import React from 'react';
import { Coins, Heart, Activity, Lightbulb, Lock } from 'lucide-react';
import type { Fortune, PlayerPublic } from '../types/api.ts';
import { ZodiacBadge } from './ZodiacBadge.tsx';

interface FortuneSlipProps {
  fortune: Fortune;
  player?: PlayerPublic;
  compact?: boolean;
  lockedBadge?: boolean;
}

export const FortuneSlip: React.FC<FortuneSlipProps> = ({
  fortune,
  player,
  compact = false,
  lockedBadge = false,
}) => {
  const stats = [
    { key: 'money', label: 'Tiền', val: fortune.stats.money, icon: Coins },
    { key: 'love', label: 'Tình', val: fortune.stats.love, icon: Heart },
    { key: 'health', label: 'Sức khỏe', val: fortune.stats.health, icon: Activity },
  ] as const;

  return (
    <article className="fortune-slip anim-unfurl" style={{ padding: compact ? '16px 14px' : '22px 18px' }}>
      <div className="stack-sm">
        <div className="row-between">
          {player ? (
            <div className="row" style={{ gap: 8, minWidth: 0 }}>
              <ZodiacBadge avatar={player.avatar} size={compact ? 32 : 38} ring />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: compact ? 13 : 14.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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

          {lockedBadge && (
            <span className="badge badge-crimson anim-stamp" title="Mỗi người chỉ rút 1 quẻ cố định">
              <Lock size={11} />
              Đã khóa
            </span>
          )}
        </div>

        <h3
          style={{
            fontSize: compact ? 19 : 24,
            color: 'var(--crimson-800)',
            marginTop: 4,
            textAlign: player ? 'left' : 'center',
          }}
        >
          {fortune.name}
        </h3>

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

        <div className="stack-sm" style={{ marginTop: 6 }}>
          {stats.map(({ key, label, val, icon: Icon }, i) => (
            <div className="stat-row" key={key}>
              <span className="stat-label" style={{ fontSize: compact ? 12 : 13 }}>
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

        <div
          className="card-soft"
          style={{
            marginTop: 6,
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
      </div>
    </article>
  );
};
