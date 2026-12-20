import React from 'react';
import type { ZodiacId } from '../types/api.ts';
import { getZodiac } from '../utils/zodiac.ts';

interface ZodiacBadgeProps {
  avatar: ZodiacId;
  size?: number;
  ring?: boolean;
  className?: string;
}

/**
 * Custom illustrated Vietnamese lacquer-style zodiac medallion SVG.
 * Renders cleanly across every OS (no inconsistent emoji faces).
 */
export const ZodiacBadge: React.FC<ZodiacBadgeProps> = ({
  avatar,
  size = 42,
  ring = false,
  className = '',
}) => {
  const z = getZodiac(avatar);

  return (
    <div
      className={className}
      title={`${z.name} (${z.animal})`}
      aria-label={`Con giáp ${z.name} - ${z.animal}`}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        flexShrink: 0,
        display: 'grid',
        placeItems: 'center',
        background: `radial-gradient(circle at 30% 25%, #fffef9 0%, ${z.bg} 78%)`,
        border: ring ? `2.5px solid #C9972E` : `1.5px solid ${z.accent}55`,
        boxShadow: ring
          ? '0 4px 12px rgba(158, 27, 30, 0.22), inset 0 1px 0 rgba(255,255,255,0.85)'
          : 'inset 0 1px 0 rgba(255,255,255,0.85), 0 2px 6px rgba(70,11,13,0.08)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <svg
        viewBox="0 0 64 64"
        width={size * 0.88}
        height={size * 0.88}
        role="img"
        aria-hidden="true"
      >
        {/* Subtle inner medallion ring */}
        <circle cx="32" cy="32" r="28" fill="none" stroke={z.accent} strokeOpacity="0.18" strokeWidth="1.5" strokeDasharray="3 3" />
        <ZodiacGlyph avatar={avatar} accent={z.accent} ink={z.ink} />
      </svg>
    </div>
  );
};

const ZodiacGlyph: React.FC<{ avatar: ZodiacId; accent: string; ink: string }> = ({ avatar, accent, ink }) => {
  switch (avatar) {
    case 'ty': // Chuột
      return (
        <g>
          <circle cx="19" cy="21" r="9" fill={accent} />
          <circle cx="19" cy="21" r="5" fill="#F9C6C9" />
          <circle cx="45" cy="21" r="9" fill={accent} />
          <circle cx="45" cy="21" r="5" fill="#F9C6C9" />
          <ellipse cx="32" cy="36" rx="16" ry="14" fill={accent} />
          <circle cx="26" cy="33" r="2.2" fill="#FFFDF8" />
          <circle cx="38" cy="33" r="2.2" fill="#FFFDF8" />
          <circle cx="26.5" cy="33" r="1.2" fill={ink} />
          <circle cx="38.5" cy="33" r="1.2" fill={ink} />
          <circle cx="32" cy="40" r="3.2" fill="#E96D7C" />
          <path d="M16 39h8M40 39h8M17 43l7-1M47 43l-7-1" stroke="#FFFDF8" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
        </g>
      );
    case 'suu': // Trâu
      return (
        <g>
          <path d="M14 27C10 17 16 12 22 15l3 8" fill="none" stroke="#E5C07B" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M50 27c4-10-2-15-8-12l-3 8" fill="none" stroke="#E5C07B" strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="32" cy="35" rx="17" ry="15" fill={accent} />
          <ellipse cx="32" cy="42" rx="11" ry="7.5" fill="#DCEAE3" />
          <circle cx="28" cy="42" r="1.7" fill={ink} />
          <circle cx="36" cy="42" r="1.7" fill={ink} />
          <circle cx="25" cy="31" r="2.3" fill={ink} />
          <circle cx="39" cy="31" r="2.3" fill={ink} />
          <path d="M29 48a3 3 0 0 0 6 0" fill="none" stroke="#D99B26" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      );
    case 'dan': // Hổ
      return (
        <g>
          <circle cx="18" cy="21" r="7" fill={accent} />
          <circle cx="46" cy="21" r="7" fill={accent} />
          <circle cx="18" cy="21" r="3.5" fill="#FDE3C8" />
          <circle cx="46" cy="21" r="3.5" fill="#FDE3C8" />
          <ellipse cx="32" cy="35" rx="17" ry="15" fill={accent} />
          <path d="M26 22l6 4 6-4M29 27h6M16 34l6 1M48 34l-6 1" stroke={ink} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="25" cy="33" r="2.2" fill={ink} />
          <circle cx="39" cy="33" r="2.2" fill={ink} />
          <ellipse cx="32" cy="41" rx="7" ry="5" fill="#FFF3E0" />
          <polygon points="32,37.5 29,41 35,41" fill={ink} />
        </g>
      );
    case 'meo': // Mèo
      return (
        <g>
          <polygon points="15,31 18,12 29,23" fill={accent} />
          <polygon points="49,31 46,12 35,23" fill={accent} />
          <polygon points="19,27 20,17 26,23" fill="#FAD1DC" />
          <polygon points="45,27 44,17 38,23" fill="#FAD1DC" />
          <ellipse cx="32" cy="36" rx="17" ry="14" fill={accent} />
          <circle cx="25" cy="34" r="2.4" fill="#FFFDF8" />
          <circle cx="39" cy="34" r="2.4" fill="#FFFDF8" />
          <circle cx="25" cy="34" r="1.4" fill={ink} />
          <circle cx="39" cy="34" r="1.4" fill={ink} />
          <path d="M32 37l-2.5 2.5h5L32 37Z" fill="#FFD1DC" />
          <path d="M28 41.5q4 3 8 0" fill="none" stroke="#FFFDF8" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M13 36l8 1M51 36l-8 1M14 40l7-1M50 40l-7-1" stroke="#FFFDF8" strokeWidth="1.4" strokeLinecap="round" />
        </g>
      );
    case 'thin': // Rồng
      return (
        <g>
          <path d="M22 22l-5-10M42 22l5-10" stroke="#9E1B1E" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M14 28c2-6 8-7 10-4M50 28c-2-6-8-7-10-4" stroke="#9E1B1E" strokeWidth="3" strokeLinecap="round" fill="none" />
          <ellipse cx="32" cy="35" rx="16" ry="14" fill={accent} />
          <ellipse cx="32" cy="40" rx="10" ry="6" fill="#FCE59B" />
          <circle cx="25" cy="31" r="2.6" fill="#FFFDF8" />
          <circle cx="39" cy="31" r="2.6" fill="#FFFDF8" />
          <circle cx="25" cy="31" r="1.4" fill={ink} />
          <circle cx="39" cy="31" r="1.4" fill={ink} />
          <circle cx="28" cy="39" r="1.6" fill={ink} />
          <circle cx="36" cy="39" r="1.6" fill={ink} />
          <path d="M22 44c-3 4 1 6 4 4M42 44c3 4-1 6-4 4" fill="none" stroke="#9E1B1E" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="18" r="3" fill="#E63946" />
        </g>
      );
    case 'ran': // Tỵ
      return (
        <g>
          <path d="M18 48c0-9 28-6 28-18s-20-16-24-6" fill="none" stroke={accent} strokeWidth="9" strokeLinecap="round" />
          <ellipse cx="26" cy="24" rx="10" ry="8" fill={accent} />
          <circle cx="23" cy="22" r="2" fill="#FFFDF8" />
          <circle cx="23" cy="22" r="1.1" fill={ink} />
          <circle cx="30" cy="22" r="2" fill="#FFFDF8" />
          <circle cx="30" cy="22" r="1.1" fill={ink} />
          <path d="M26 32v4l-2 2M26 36l2 2" fill="none" stroke="#E04F5F" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="38" cy="31" r="2" fill="#E8C15A" />
          <circle cx="30" cy="40" r="2" fill="#E8C15A" />
        </g>
      );
    case 'ngo': // Ngựa
      return (
        <g>
          <polygon points="20,25 18,12 27,20" fill={accent} />
          <polygon points="44,25 46,12 37,20" fill={accent} />
          <path d="M27 16q5-5 10 0l-5 8Z" fill="#E8C15A" />
          <rect x="20" y="21" width="24" height="27" rx="12" fill={accent} />
          <ellipse cx="32" cy="42" rx="10" ry="7" fill="#F9DDD7" />
          <circle cx="26" cy="31" r="2.2" fill="#FFFDF8" />
          <circle cx="38" cy="31" r="2.2" fill="#FFFDF8" />
          <circle cx="26" cy="31" r="1.2" fill={ink} />
          <circle cx="38" cy="31" r="1.2" fill={ink} />
          <circle cx="28" cy="42" r="1.8" fill={ink} />
          <circle cx="36" cy="42" r="1.8" fill={ink} />
        </g>
      );
    case 'mui': // Dê
      return (
        <g>
          <path d="M20 22c-6-6-2-12 5-8M44 22c6-6 2-12-5-8" fill="none" stroke="#B89352" strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="16" cy="30" rx="5.5" ry="3" fill={accent} transform="rotate(-22 16 30)" />
          <ellipse cx="48" cy="30" rx="5.5" ry="3" fill={accent} transform="rotate(22 48 30)" />
          <circle cx="25" cy="22" r="6" fill="#FFFDF8" />
          <circle cx="32" cy="19" r="6.5" fill="#FFFDF8" />
          <circle cx="39" cy="22" r="6" fill="#FFFDF8" />
          <ellipse cx="32" cy="36" rx="14" ry="13" fill="#FFF5E6" stroke={accent} strokeWidth="2" />
          <circle cx="27" cy="33" r="2" fill={ink} />
          <circle cx="37" cy="33" r="2" fill={ink} />
          <path d="M32 39l-2-2h4l-2 2Zm0 0v3m-3 0a3 3 0 0 0 6 0" fill="none" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case 'than': // Khỉ
      return (
        <g>
          <circle cx="15" cy="32" r="6.5" fill={accent} />
          <circle cx="15" cy="32" r="3.5" fill="#FDE0C2" />
          <circle cx="49" cy="32" r="6.5" fill={accent} />
          <circle cx="49" cy="32" r="3.5" fill="#FDE0C2" />
          <circle cx="32" cy="34" r="16" fill={accent} />
          <path d="M22 29c0-5 7-6 10-2 3-4 10-3 10 2 0 11-4 17-10 17s-10-6-10-17Z" fill="#FDE0C2" />
          <circle cx="27" cy="31" r="2.2" fill={ink} />
          <circle cx="37" cy="31" r="2.2" fill={ink} />
          <path d="M27 39q5 4.5 10 0" fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" />
        </g>
      );
    case 'dau': // Gà
      return (
        <g>
          <path d="M24 21c0-6 5-7 6-3 1-6 7-6 7 0 2-3 6-1 5 4" fill="#D93829" />
          <circle cx="32" cy="35" r="15.5" fill="#FFF7E8" stroke={accent} strokeWidth="2" />
          <circle cx="25" cy="32" r="2.2" fill={ink} />
          <circle cx="39" cy="32" r="2.2" fill={ink} />
          <polygon points="32,33 27,38 37,38" fill="#E9A324" />
          <ellipse cx="32" cy="42" rx="3.2" ry="4" fill="#D93829" />
        </g>
      );
    case 'tuat': // Chó
      return (
        <g>
          <ellipse cx="16" cy="31" rx="6" ry="11" fill={ink} transform="rotate(14 16 31)" />
          <ellipse cx="48" cy="31" rx="6" ry="11" fill={ink} transform="rotate(-14 48 31)" />
          <ellipse cx="32" cy="34" rx="16" ry="15" fill={accent} />
          <ellipse cx="32" cy="40" rx="10" ry="7.5" fill="#F5E5D5" />
          <circle cx="25" cy="30" r="2.3" fill={ink} />
          <circle cx="39" cy="30" r="2.3" fill={ink} />
          <ellipse cx="32" cy="37" rx="3.8" ry="2.6" fill={ink} />
          <path d="M32 39.5v2.5m-4 0q4 3 8 0" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case 'hoi': // Heo
      return (
        <g>
          <polygon points="15,28 17,15 27,22" fill={accent} />
          <polygon points="49,28 47,15 37,22" fill={accent} />
          <ellipse cx="32" cy="35" rx="17" ry="15" fill={accent} />
          <circle cx="24" cy="31" r="2.2" fill={ink} />
          <circle cx="40" cy="31" r="2.2" fill={ink} />
          <ellipse cx="32" cy="40" rx="9" ry="6.2" fill="#FBD5DA" />
          <ellipse cx="28.5" cy="40" rx="1.8" ry="2.6" fill={ink} />
          <ellipse cx="35.5" cy="40" rx="1.8" ry="2.6" fill={ink} />
        </g>
      );
  }
};
