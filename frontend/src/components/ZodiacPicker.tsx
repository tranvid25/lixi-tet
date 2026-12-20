import React from 'react';
import type { ZodiacId } from '../types/api.ts';
import { ZODIAC_LIST } from '../utils/zodiac.ts';
import { ZodiacBadge } from './ZodiacBadge.tsx';

interface ZodiacPickerProps {
  value: ZodiacId;
  onChange: (id: ZodiacId) => void;
  takenAvatars?: ZodiacId[];
}

export const ZodiacPicker: React.FC<ZodiacPickerProps> = ({
  value,
  onChange,
  takenAvatars = [],
}) => {
  const takenSet = new Set(takenAvatars);

  return (
    <div className="field">
      <div className="field-label">
        <span>Chọn con giáp đại diện</span>
        {takenAvatars.length > 0 && (
          <span className="field-hint" style={{ fontWeight: 500 }}>
            Chấm vàng: có người chọn (vẫn trùng được)
          </span>
        )}
      </div>
      <div className="zodiac-grid" role="radiogroup" aria-label="12 con giáp">
        {ZODIAC_LIST.map((z) => {
          const selected = value === z.id;
          const taken = takenSet.has(z.id);
          return (
            <button
              key={z.id}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${z.name} - ${z.animal}`}
              className={`zodiac-tile ${selected ? 'selected' : ''}`}
              onClick={() => onChange(z.id)}
            >
              {taken && <span className="zodiac-taken-dot" title="Đã có người chọn" />}
              <ZodiacBadge avatar={z.id} size={38} ring={selected} />
              <span className="zodiac-tile-label">{z.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
