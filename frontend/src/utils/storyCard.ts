import type { SummaryResponse } from '../types/api.ts';
import { formatVnd } from './format.ts';
import { getZodiac } from './zodiac.ts';

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
    out = out.slice(0, -1);
  }
  return out + '…';
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    // Split an unusually long single word only if it exceeds maxWidth by itself
    if (ctx.measureText(word).width <= maxWidth) {
      current = word;
    } else {
      let chunk = '';
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      current = chunk;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Compute wrapped title lines without truncating any title text.
 * Scales title font down smoothly when a card has many titles in a dense grid
 * so all titles remain fully visible inside the card bounds.
 */
function fitTitles(
  ctx: CanvasRenderingContext2D,
  titles: string[],
  maxWidth: number,
  maxHeight: number,
  initialFontSize: number,
  minFontSize: number
): { fontSize: number; lineHeight: number; lines: string[] } {
  const titleText = `★ ${titles.join(' · ')}`;
  for (let fontSize = initialFontSize; fontSize >= minFontSize; fontSize -= 0.5) {
    ctx.font = `700 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    const lineHeight = fontSize * 1.24;
    const lines = wrapTextLines(ctx, titleText, maxWidth);
    if (lines.length * lineHeight <= maxHeight) {
      return { fontSize, lineHeight, lines };
    }
  }
  ctx.font = `700 ${minFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  return {
    fontSize: minFontSize,
    lineHeight: minFontSize * 1.2,
    lines: wrapTextLines(ctx, titleText, maxWidth),
  };
}

export async function drawSummaryStoryCard(
  canvas: HTMLCanvasElement,
  summary: SummaryResponse
): Promise<void> {
  // Ensure fonts loaded before painting
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with fallback fonts
    }
  }

  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background — Rich Vermilion Lacquer Gradient
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.18, 80, W * 0.5, H * 0.55, 1300);
  bg.addColorStop(0, '#B92428');
  bg.addColorStop(0.42, '#8F1619');
  bg.addColorStop(1, '#4A0B0D');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative blossom dots & glow circles
  ctx.save();
  ctx.fillStyle = 'rgba(246, 229, 184, 0.08)';
  for (const [cx, cy, r] of [
    [120, 260, 180],
    [960, 340, 220],
    [160, 1620, 260],
    [940, 1520, 200],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Golden floating petals accents
  const petals = [
    [120, 160, 18, 0.45, '#F2C14E'],
    [940, 210, 16, 0.4, '#F6BAC3'],
    [870, 410, 14, 0.35, '#F2C14E'],
    [175, 450, 15, 0.38, '#F6BAC3'],
    [960, 1640, 18, 0.4, '#F2C14E'],
    [140, 1710, 14, 0.36, '#F6BAC3'],
  ] as const;
  for (const [px, py, pr, alpha, col] of petals) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = col;
    ctx.translate(px, py);
    ctx.rotate(px % 3);
    ctx.beginPath();
    ctx.ellipse(0, 0, pr, pr * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Outer Double Gilded Border
  ctx.strokeStyle = '#E8C15A';
  ctx.lineWidth = 4;
  roundRect(ctx, 42, 42, W - 84, H - 84, 34);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(246, 229, 184, 0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, 58, 58, W - 116, H - 116, 26);
  ctx.stroke();

  // Corner ornaments
  const corners = [
    [76, 76, 1, 1],
    [W - 76, 76, -1, 1],
    [76, H - 76, 1, -1],
    [W - 76, H - 76, -1, -1],
  ];
  ctx.strokeStyle = '#F5DC89';
  ctx.lineWidth = 5;
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * 42, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * 42);
    ctx.stroke();
  }

  // Top Seal Medallion
  const sealGrad = ctx.createLinearGradient(490, 108, 590, 208);
  sealGrad.addColorStop(0, '#F7E29A');
  sealGrad.addColorStop(1, '#B88414');
  ctx.fillStyle = sealGrad;
  ctx.beginPath();
  ctx.arc(W / 2, 160, 52, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#5E0F12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(W / 2, 160, 44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#5E0F12';
  ctx.font = '800 52px "Playfair Display", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', W / 2, 164);

  // Eyebrow
  ctx.fillStyle = '#F3D783';
  ctx.font = '700 26px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('XIN XĂM CẢ NHÀ  ·  TẾT ĐINH MÙI 2027', W / 2, 258);

  // Room Name Title (fits up to 60 chars cleanly across 1-2 lines without truncation)
  ctx.fillStyle = '#FFF9E8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const maxTitleW = 880;
  let titleFontSize = 62;
  let titleLines: string[] = [];
  for (let fs = 62; fs >= 38; fs -= 2) {
    ctx.font = `800 ${fs}px "Playfair Display", Georgia, serif`;
    const lines = wrapTextLines(ctx, summary.roomName, maxTitleW);
    titleFontSize = fs;
    titleLines = lines;
    if (lines.length <= 2) break;
  }
  const titleLineH = titleFontSize * 1.16;
  const titleStartY = 304 + (titleLines.length === 1 ? 26 : 6);
  ctx.font = `800 ${titleFontSize}px "Playfair Display", Georgia, serif`;
  titleLines.slice(0, 2).forEach((line, i) => {
    const text = i === 1 && titleLines.length > 2 ? truncateText(ctx, line + '…', maxTitleW) : line;
    ctx.fillText(text, W / 2, titleStartY + i * titleLineH);
  });

  // Gold divider line
  const dividerY = titleLines.length === 1 ? 390 : titleStartY + titleLineH + titleFontSize * 0.52;
  const divGrad = ctx.createLinearGradient(220, dividerY + 2, W - 220, dividerY + 2);
  divGrad.addColorStop(0, 'rgba(232,193,90,0)');
  divGrad.addColorStop(0.5, '#E8C15A');
  divGrad.addColorStop(1, 'rgba(232,193,90,0)');
  ctx.fillStyle = divGrad;
  ctx.fillRect(220, dividerY, W - 440, 3);

  let cursorY = dividerY + 36;

  // Top Bag Highlight Banner (when money mode used)
  if (summary.topBag) {
    const winner = summary.players.find((p) => p.id === summary.topBag?.playerId);
    const boxW = W - 180;
    const boxX = 90;
    const boxH = 148;

    const topGrad = ctx.createLinearGradient(boxX, cursorY, boxX + boxW, cursorY + boxH);
    topGrad.addColorStop(0, '#FFF5CC');
    topGrad.addColorStop(0.5, '#F3D783');
    topGrad.addColorStop(1, '#DFA93C');
    ctx.fillStyle = topGrad;
    roundRect(ctx, boxX, cursorY, boxW, boxH, 24);
    ctx.fill();

    ctx.strokeStyle = '#704B0B';
    ctx.lineWidth = 2.5;
    roundRect(ctx, boxX + 6, cursorY + 6, boxW - 12, boxH - 12, 20);
    ctx.stroke();

    ctx.fillStyle = '#704B0B';
    ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('★  VÍA LỘC ĐẦU NĂM — BAO TO NHẤT  ★', W / 2, cursorY + 44);

    ctx.fillStyle = '#5E0F12';
    ctx.font = '800 42px "Playfair Display", Georgia, serif';
    const winnerLabel = `${winner?.name ?? '—'}  ·  ${formatVnd(summary.topBag.amount)}`;
    ctx.fillText(truncateText(ctx, winnerLabel, boxW - 60), W / 2, cursorY + 102);

    cursorY += boxH + 34;
  }

  // Player Cards Area
  const footerTop = 1735;
  const availableH = footerTop - cursorY - 10;
  const players = summary.players;
  const count = players.length;

  const cols = count > 16 ? 3 : count >= 6 ? 2 : 1;
  const rows = Math.ceil(Math.max(1, count) / cols);
  const gapX = cols === 3 ? 12 : cols === 2 ? 18 : 0;
  const gapY = cols === 3 ? 8 : count > 10 ? 10 : 18;
  const areaX = 80;
  const areaW = W - 160;
  const cardW = (areaW - gapX * (cols - 1)) / cols;
  const rawCardH = (availableH - gapY * (rows - 1)) / rows;
  const maxCardH = cols === 3 ? 132 : cols === 2 ? 195 : 220;
  const cardH = Math.min(maxCardH, rawCardH);

  // Vertically center cards if few players
  const totalGridH = rows * cardH + (rows - 1) * gapY;
  const startY = cursorY + Math.max(0, (availableH - totalGridH) * 0.25);

  players.forEach((p, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = areaX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    // Ivory card background
    ctx.fillStyle = '#FFFDF6';
    roundRect(ctx, x, y, cardW, cardH, cols === 3 ? 14 : 20);
    ctx.fill();

    ctx.strokeStyle = 'rgba(201, 151, 46, 0.72)';
    ctx.lineWidth = cols === 3 ? 2 : 2.5;
    roundRect(ctx, x, y, cardW, cardH, cols === 3 ? 14 : 20);
    ctx.stroke();

    const z = getZodiac(p.avatar);
    const fName = p.fortuneName ?? 'Chưa rút quẻ';
    const useInlineHeader = cols === 3 || cardH < 155;

    if (useInlineHeader) {
      const padX = cols === 3 ? 10 : 14;
      const padTop = cols === 3 ? 7 : 10;
      const r = cols === 3 ? 11.5 : 16;
      const cx = x + padX + r;
      const cy = y + padTop + r;

      ctx.fillStyle = z.bg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = z.accent;
      ctx.lineWidth = cols === 3 ? 1.5 : 2;
      ctx.stroke();

      ctx.fillStyle = z.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(r * 1.02)}px Georgia, serif`;
      ctx.fillText(z.han, cx, cy + 0.5);

      const fullW = cardW - padX * 2;
      const nameX = cx + r + (cols === 3 ? 7 : 10);
      const nameMaxW = x + cardW - padX - nameX;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#5E0F12';
      ctx.font = `800 ${cols === 3 ? 15 : 20}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillText(truncateText(ctx, p.name, nameMaxW), nameX, cy);

      const fortuneY = y + padTop + r * 2 + (cols === 3 ? 10 : 13);
      ctx.fillStyle = '#8C6214';
      ctx.font = `700 ${cols === 3 ? 12.5 : 16.5}px "Playfair Display", Georgia, serif`;
      ctx.fillText(truncateText(ctx, fName, fullW), x + padX, fortuneY);

      if (p.titles.length > 0) {
        const titlesTop = fortuneY + (cols === 3 ? 11 : 14);
        const titlesMaxH = y + cardH - 6 - titlesTop;
        const fitted = fitTitles(
          ctx,
          p.titles,
          fullW,
          Math.max(18, titlesMaxH),
          cols === 3 ? 11 : 14.5,
          cols === 3 ? 8.5 : 10
        );
        ctx.fillStyle = '#175C45';
        ctx.font = `700 ${fitted.fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
        ctx.textBaseline = 'top';
        fitted.lines.forEach((line, li) => {
          ctx.fillText(line, x + padX, titlesTop + li * fitted.lineHeight);
        });
      }
    } else {
      // Classic spacious side-by-side layout (1-5 players, or taller 2-col cards)
      const r = Math.min(38, cardH * 0.28);
      const cx = x + 24 + r;
      const cy = y + cardH / 2;

      ctx.fillStyle = z.bg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = z.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = z.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(r * 0.92)}px Georgia, serif`;
      ctx.fillText(z.han, cx, cy + 1);

      const tx = cx + r + 20;
      const maxTw = x + cardW - tx - 22;
      const nameFs = cols === 2 ? 25 : 31;
      const fortuneFs = cols === 2 ? 20 : 24;
      const titlesInitFs = cols === 2 ? 17 : 20;

      // Measure wrapped titles so the whole text block centers nicely inside the card
      const nameH = nameFs * 1.25;
      const fortuneH = fortuneFs * 1.28;
      const gap1 = 6;
      const gap2 = p.titles.length > 0 ? 8 : 0;
      const padV = 16;
      const maxTitlesH = Math.max(24, cardH - padV * 2 - nameH - fortuneH - gap1 - gap2);
      const fitted = p.titles.length > 0
        ? fitTitles(ctx, p.titles, maxTw, maxTitlesH, titlesInitFs, 11.5)
        : null;
      const titlesH = fitted ? fitted.lines.length * fitted.lineHeight : 0;
      const blockH = nameH + gap1 + fortuneH + (fitted ? gap2 + titlesH : 0);
      let ty = y + Math.max(padV, (cardH - blockH) / 2);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#5E0F12';
      ctx.font = `800 ${nameFs}px "Be Vietnam Pro", system-ui, sans-serif`;
      ctx.fillText(truncateText(ctx, p.name, maxTw), tx, ty);
      ty += nameH + gap1;

      ctx.fillStyle = '#8C6214';
      ctx.font = `700 ${fortuneFs}px "Playfair Display", Georgia, serif`;
      ctx.fillText(truncateText(ctx, fName, maxTw), tx, ty);
      ty += fortuneH + gap2;

      if (fitted) {
        ctx.fillStyle = '#175C45';
        ctx.font = `700 ${fitted.fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
        fitted.lines.forEach((line, li) => {
          ctx.fillText(line, tx, ty + li * fitted.lineHeight);
        });
      }
    }
  });

  // Footer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(246, 229, 184, 0.45)';
  ctx.fillRect(260, 1756, W - 520, 2);

  ctx.fillStyle = '#F6E5B8';
  ctx.font = '700 28px "Playfair Display", Georgia, serif';
  ctx.fillText('Chúc cả nhà năm mới vạn sự như ý!', W / 2, 1804);

  ctx.fillStyle = 'rgba(246, 229, 184, 0.75)';
  ctx.font = '500 20px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(`${summary.players.length} thành viên  ·  Xin xăm cả nhà`, W / 2, 1844);
}
