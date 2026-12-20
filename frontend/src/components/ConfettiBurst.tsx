import React, { useMemo } from 'react';

const COLORS = ['#D4373B', '#E8C15A', '#C9972E', '#F497A6', '#2B9370', '#FFE499'];

export const ConfettiBurst: React.FC<{ burstKey: number }> = ({ burstKey }) => {
  const pieces = useMemo(() => {
    if (burstKey === 0) return [];
    return Array.from({ length: 34 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 34 + (Math.random() - 0.5) * 0.25;
      const dist = 110 + Math.random() * 190;
      const tx = Math.cos(angle) * dist;
      const ty = Math.sin(angle) * dist - 60;
      const rot = (Math.random() - 0.5) * 680;
      return {
        color: COLORS[i % COLORS.length],
        tx: `${tx.toFixed(0)}px`,
        ty: `${ty.toFixed(0)}px`,
        rot: `${rot.toFixed(0)}deg`,
        delay: `${(Math.random() * 0.12).toFixed(2)}s`,
        w: i % 3 === 0 ? 7 : 10,
        h: i % 3 === 0 ? 15 : 10,
      };
    });
  }, [burstKey]);

  if (burstKey === 0) return null;

  return (
    <div key={burstKey} className="confetti-layer" aria-hidden="true">
      {pieces.map((p, idx) => (
        <span
          key={idx}
          className="confetti-piece"
          style={{
            width: p.w,
            height: p.h,
            backgroundColor: p.color,
            animationDelay: p.delay,
            ['--tx' as string]: p.tx,
            ['--ty' as string]: p.ty,
            ['--rot' as string]: p.rot,
          }}
        />
      ))}
    </div>
  );
};
