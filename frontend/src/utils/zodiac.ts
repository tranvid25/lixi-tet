import type { ZodiacId } from '../types/api.ts';

export interface ZodiacMeta {
  id: ZodiacId;
  name: string;
  animal: string;
  han: string;
  bg: string;
  accent: string;
  ink: string;
  trait: string;
}

export const ZODIAC_LIST: readonly ZodiacMeta[] = [
  { id: 'ty', name: 'Tý', animal: 'Chuột', han: '鼠', bg: '#F7E7CE', accent: '#B85D19', ink: '#4A260D', trait: 'Nhanh trí' },
  { id: 'suu', name: 'Sửu', animal: 'Trâu', han: '牛', bg: '#E6EFEA', accent: '#2E6F57', ink: '#143327', trait: 'Chăm chỉ' },
  { id: 'dan', name: 'Dần', animal: 'Hổ', han: '虎', bg: '#FCE3D4', accent: '#C84B20', ink: '#4F1B08', trait: 'Khí chất' },
  { id: 'meo', name: 'Mão', animal: 'Mèo', han: '猫', bg: '#FDE7EC', accent: '#BE4563', ink: '#4D1827', trait: 'Duyên dáng' },
  { id: 'thin', name: 'Thìn', animal: 'Rồng', han: '龍', bg: '#FBF0CC', accent: '#B88414', ink: '#4B3405', trait: 'Bứt phá' },
  { id: 'ran', name: 'Tỵ', animal: 'Rắn', han: '蛇', bg: '#E5EFEA', accent: '#226C5B', ink: '#10312A', trait: 'Tinh tế' },
  { id: 'ngo', name: 'Ngọ', animal: 'Ngựa', han: '馬', bg: '#FAE2DD', accent: '#B3261E', ink: '#4A0F0C', trait: 'Nhiệt huyết' },
  { id: 'mui', name: 'Mùi', animal: 'Dê', han: '羊', bg: '#F2EBD9', accent: '#8E6D3A', ink: '#3B2C16', trait: 'Hòa nhã' },
  { id: 'than', name: 'Thân', animal: 'Khỉ', han: '猴', bg: '#F9E6D2', accent: '#C25F1C', ink: '#4E2408', trait: 'Lanh lợi' },
  { id: 'dau', name: 'Dậu', animal: 'Gà', han: '雞', bg: '#FCE7D9', accent: '#B9422B', ink: '#4B190F', trait: 'Sắc sảo' },
  { id: 'tuat', name: 'Tuất', animal: 'Chó', han: '犬', bg: '#EFE6DC', accent: '#7E5438', ink: '#352216', trait: 'Chân thành' },
  { id: 'hoi', name: 'Hợi', animal: 'Heo', han: '豬', bg: '#FDE6E7', accent: '#C14D5C', ink: '#4F1B22', trait: 'Sung túc' },
] as const;

export const ZODIAC_MAP: Record<ZodiacId, ZodiacMeta> = ZODIAC_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ZodiacId, ZodiacMeta>
);

export function getZodiac(id: ZodiacId): ZodiacMeta {
  return ZODIAC_MAP[id] ?? ZODIAC_LIST[0];
}
