import React from 'react';

const PETALS = [
  { left: '5%', size: 13, dur: 13, delay: 0, drift: 52, color: '#F3C14B' },
  { left: '15%', size: 10, dur: 17, delay: 2.5, drift: -42, color: '#F594A5' },
  { left: '28%', size: 12, dur: 15, delay: 6, drift: 60, color: '#F5CE62' },
  { left: '42%', size: 9, dur: 19, delay: 1, drift: -36, color: '#F8BCC7' },
  { left: '58%', size: 13, dur: 14, delay: 4.5, drift: 48, color: '#F3C14B' },
  { left: '72%', size: 10, dur: 16, delay: 7.5, drift: -52, color: '#F594A5' },
  { left: '84%', size: 12, dur: 18, delay: 3, drift: 44, color: '#F5CE62' },
  { left: '93%', size: 9, dur: 15, delay: 8.5, drift: -40, color: '#F8BCC7' },
];

const SPARKS = [
  { left: '11%', top: '22%', delay: '0s', dur: '3.2s' },
  { left: '88%', top: '19%', delay: '1.1s', dur: '2.8s' },
  { left: '7%', top: '64%', delay: '2.1s', dur: '3.6s' },
  { left: '91%', top: '68%', delay: '0.7s', dur: '3.1s' },
  { left: '22%', top: '42%', delay: '1.6s', dur: '2.9s' },
  { left: '79%', top: '45%', delay: '2.5s', dur: '3.4s' },
];

export const PetalsBackground: React.FC = () => (
  <div className="petals-layer" aria-hidden="true">
    {PETALS.map((p, i) => (
      <span
        key={i}
        className="petal"
        style={{
          left: p.left,
          width: p.size,
          height: p.size * 0.8,
          backgroundColor: p.color,
          animationDuration: `${p.dur}s`,
          animationDelay: `${p.delay}s`,
          ['--drift' as string]: `${p.drift}px`,
        }}
      />
    ))}
    {SPARKS.map((s, i) => (
      <span
        key={`sp-${i}`}
        className="gold-spark"
        style={{
          left: s.left,
          top: s.top,
          animationDelay: s.delay,
          animationDuration: s.dur,
        }}
      />
    ))}
  </div>
);

export const LanternSvg: React.FC<{ size?: number; className?: string }> = ({
  size = 54,
  className = '',
}) => (
  <svg
    width={size}
    height={size * 1.85}
    viewBox="0 0 64 118"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="lanternGlow" cx="42%" cy="38%" r="62%">
        <stop offset="0%" stopColor="#FF7A5A" />
        <stop offset="48%" stopColor="#C82125" />
        <stop offset="100%" stopColor="#6B0D10" />
      </radialGradient>
      <linearGradient id="lanternGold" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#8C6214" />
        <stop offset="45%" stopColor="#F9E29A" />
        <stop offset="100%" stopColor="#8C6214" />
      </linearGradient>
    </defs>
    {/* Cord */}
    <line x1="32" y1="0" x2="32" y2="20" stroke="#9E6E14" strokeWidth="2.5" />
    {/* Top cap */}
    <rect x="21" y="18" width="22" height="7" rx="3" fill="url(#lanternGold)" />
    {/* Lantern body */}
    <ellipse cx="32" cy="48" rx="22" ry="25" fill="url(#lanternGlow)" stroke="#E5BC52" strokeWidth="1.5" />
    {/* Ribs */}
    <ellipse cx="32" cy="48" rx="11" ry="24.5" fill="none" stroke="#F3D780" strokeOpacity="0.45" strokeWidth="1.2" />
    <line x1="32" y1="23.5" x2="32" y2="72.5" stroke="#F3D780" strokeOpacity="0.42" strokeWidth="1.2" />
    {/* Gold center band text */}
    <circle cx="32" cy="48" r="10.5" fill="#FDF3D4" stroke="#C9972E" strokeWidth="1.5" />
    <text
      x="32"
      y="52.5"
      textAnchor="middle"
      fontFamily="Playfair Display, Georgia, serif"
      fontWeight="800"
      fontSize="12"
      fill="#8F1619"
    >
      春
    </text>
    {/* Bottom cap */}
    <rect x="21" y="71" width="22" height="7" rx="3" fill="url(#lanternGold)" />
    {/* Tassel */}
    <circle cx="32" cy="82" r="3.5" fill="#E5BC52" />
    <path d="M29 85 L27 110 M32 85 L32 114 M35 85 L37 110" stroke="#C12429" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

export const XamCylinderSvg: React.FC<{ shaking?: boolean; drawn?: boolean; size?: number }> = ({
  shaking = false,
  drawn = false,
  size = 190,
}) => {
  const sticks = [
    { x: 64, rot: -16, h: 48, color: '#E8C15A' },
    { x: 75, rot: -9, h: 56, color: '#D9AE42' },
    { x: 86, rot: -4, h: 60, color: '#F2D06B' },
    { x: 96, rot: 0, h: 65, color: '#FFE596', lucky: true },
    { x: 106, rot: 5, h: 58, color: '#E2BA50' },
    { x: 116, rot: 11, h: 52, color: '#D3A638' },
    { x: 125, rot: 18, h: 44, color: '#C8992E' },
  ];

  return (
    <svg
      width={size}
      height={size * 1.16}
      viewBox="0 0 190 220"
      className={shaking ? 'anim-shake' : 'anim-float'}
      role="img"
      aria-label="Ống xăm Tết"
    >
      <defs>
        <linearGradient id="cylBody" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#4A090B" />
          <stop offset="24%" stopColor="#C8282C" />
          <stop offset="52%" stopColor="#9E1B1E" />
          <stop offset="82%" stopColor="#6E0F13" />
          <stop offset="100%" stopColor="#3B0608" />
        </linearGradient>
        <linearGradient id="goldBand" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7C530D" />
          <stop offset="28%" stopColor="#FBE5A2" />
          <stop offset="62%" stopColor="#CE9828" />
          <stop offset="100%" stopColor="#6E490A" />
        </linearGradient>
      </defs>

      {/* Sticks inside */}
      <g>
        {sticks.map((s, idx) => (
          <g
            key={idx}
            className={drawn && s.lucky ? 'anim-stick-rise' : ''}
            transform={`rotate(${s.rot} ${s.x} 95)`}
          >
            <rect
              x={s.x - 4}
              y={96 - s.h}
              width="8.5"
              height={s.h + 18}
              rx="4.2"
              fill={s.color}
              stroke="#7A530D"
              strokeWidth="1"
            />
            <rect x={s.x - 3} y={96 - s.h + 4} width="6.5" height="12" rx="2" fill="#B11D22" />
            {s.lucky && (
              <circle cx={s.x + 0.25} cy={96 - s.h + 10} r="2.4" fill="#FFF1B0" />
            )}
          </g>
        ))}
      </g>

      {/* Rim shadow / interior */}
      <ellipse cx="95" cy="96" rx="46" ry="12" fill="#3B090B" />
      <ellipse cx="95" cy="96" rx="42" ry="9" fill="#2A0607" />

      {/* Main Cylinder Body */}
      <path
        d="M49 96 L56 186 C56 196 134 196 134 186 L141 96 C141 106 49 106 49 96 Z"
        fill="url(#cylBody)"
        stroke="#460B0D"
        strokeWidth="1.5"
      />

      {/* Specular Lacquer Highlight */}
      <path
        d="M66 112 L70 174"
        stroke="rgba(255, 224, 178, 0.28)"
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* Top & Bottom Gold Bands */}
      <path
        d="M49 96 C49 107 141 107 141 96 L141 109 C141 120 49 120 49 109 Z"
        fill="url(#goldBand)"
      />
      <path
        d="M55 169 C55 179 135 179 135 169 L134 184 C134 194 56 194 56 184 Z"
        fill="url(#goldBand)"
      />

      {/* Center Medallion */}
      <circle cx="95" cy="142" r="25" fill="#FDF4DC" stroke="url(#goldBand)" strokeWidth="3.5" />
      <circle cx="95" cy="142" r="19.5" fill="none" stroke="#9E1B1E" strokeWidth="1.1" strokeDasharray="2.5 2.5" />
      <text
        x="95"
        y="150"
        textAnchor="middle"
        fontFamily="Playfair Display, Georgia, serif"
        fontWeight="800"
        fontSize="24"
        fill="#9E1B1E"
      >
        籤
      </text>

      {/* Gold dots */}
      <circle cx="64" cy="136" r="3" fill="#F3D780" opacity="0.72" />
      <circle cx="126" cy="136" r="3" fill="#F3D780" opacity="0.72" />

      {/* Ground shadow */}
      <ellipse cx="95" cy="203" rx="46" ry="8" fill="rgba(70,11,13,0.2)" />
    </svg>
  );
};
