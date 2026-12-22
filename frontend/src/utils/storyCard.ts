import type { Fortune, SummaryResponse, ZodiacId } from '../types/api.ts';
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

async function ensureFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continue with fallback fonts
    }
  }
}

function drawStoryBackdrop(ctx: CanvasRenderingContext2D, W: number, H: number): void {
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
}

function fitWrappedBlock(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxHeight: number,
  initialFontSize: number,
  minFontSize: number,
  fontTemplate: (fs: number) => string
): { fontSize: number; lineHeight: number; lines: string[] } {
  for (let fs = initialFontSize; fs >= minFontSize; fs -= 1) {
    ctx.font = fontTemplate(fs);
    const lineHeight = fs * 1.38;
    const lines = wrapTextLines(ctx, text, maxWidth);
    if (lines.length * lineHeight <= maxHeight) {
      return { fontSize: fs, lineHeight, lines };
    }
  }
  ctx.font = fontTemplate(minFontSize);
  const lineHeight = minFontSize * 1.32;
  const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));
  const rawLines = wrapTextLines(ctx, text, maxWidth);
  const lines = rawLines.slice(0, maxLines);
  if (rawLines.length > maxLines && lines.length > 0) {
    lines[lines.length - 1] = truncateText(ctx, lines[lines.length - 1] + '…', maxWidth);
  }
  return { fontSize: minFontSize, lineHeight, lines };
}

export async function drawSummaryStoryCard(
  canvas: HTMLCanvasElement,
  summary: SummaryResponse
): Promise<void> {
  await ensureFontsReady();

  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawStoryBackdrop(ctx, W, H);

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

export interface FortuneStoryCardInput {
  playerName: string;
  avatar: ZodiacId;
  fortune: Fortune;
}

export async function drawFortuneStoryCard(
  canvas: HTMLCanvasElement,
  input: FortuneStoryCardInput
): Promise<void> {
  await ensureFontsReady();

  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawStoryBackdrop(ctx, W, H);

  const { playerName, avatar, fortune } = input;
  const z = getZodiac(avatar);

  // Eyebrow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F3D783';
  ctx.font = '700 26px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('QUẺ ĐẦU XUÂN  ·  ĐINH MÙI 2027', W / 2, 248);

  // Player identity pill (fits 24-char names + Can Chi without truncation!)
  const identityLabel = fortune.yearReading
    ? `${playerName}  ·  ${fortune.yearReading.canChi}`
    : `${playerName}  ·  Tuổi ${z.name}`;
  const maxPillW = W - 140; // 940px
  const maxIdentityTextW = maxPillW - 116; // room for zodiac circle + padding

  // Pick largest font size (30 -> 20px) that fits cleanly on 1 line; wrap to 2 lines if still wider
  let idFontSize = 30;
  let idLines: string[] = [identityLabel];
  let singleLineW = 0;
  for (let fs = 30; fs >= 20; fs -= 1) {
    ctx.font = `800 ${fs}px "Be Vietnam Pro", system-ui, sans-serif`;
    const w = ctx.measureText(identityLabel).width;
    if (w <= maxIdentityTextW) {
      idFontSize = fs;
      singleLineW = w;
      idLines = [identityLabel];
      break;
    }
    if (fs === 20) {
      idFontSize = 22;
      ctx.font = `800 ${idFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      idLines = wrapTextLines(ctx, identityLabel, maxIdentityTextW).slice(0, 2);
      singleLineW = Math.max(...idLines.map((l) => ctx.measureText(l).width));
    }
  }

  const pillH = idLines.length === 1 ? 74 : 90;
  const pillW = Math.min(maxPillW, Math.max(420, singleLineW + 124));
  const pillX = (W - pillW) / 2;
  const pillY = idLines.length === 1 ? 286 : 276;
  ctx.fillStyle = 'rgba(255, 250, 232, 0.14)';
  roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(243, 215, 128, 0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.stroke();

  const pCircleX = pillX + 42;
  const pCircleY = pillY + pillH / 2;
  ctx.fillStyle = z.bg;
  ctx.beginPath();
  ctx.arc(pCircleX, pCircleY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = z.accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = z.ink;
  ctx.font = '700 27px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(z.han, pCircleX, pCircleY + 1);

  ctx.fillStyle = '#FFF9E8';
  ctx.font = `800 ${idFontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
  const idTextCenterX = pillX + 76 + (pillW - 96) / 2;
  if (idLines.length === 1) {
    ctx.fillText(idLines[0], idTextCenterX, pCircleY + 1);
  } else {
    const idLineH = idFontSize * 1.25;
    ctx.fillText(idLines[0], idTextCenterX, pCircleY - idLineH / 2 + 1);
    ctx.fillText(idLines[1], idTextCenterX, pCircleY + idLineH / 2 + 1);
  }

  // Main Ivory Keepsake Card
  const cardX = 84;
  const cardY = 386;
  const cardW = W - 168;
  const cardH = 1338;
  const cardBottom = cardY + cardH;
  const padX = 48;
  const innerX = cardX + padX;
  const innerW = cardW - padX * 2;

  ctx.fillStyle = '#FFFDF7';
  roundRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.fill();
  ctx.strokeStyle = '#E8C15A';
  ctx.lineWidth = 4;
  roundRect(ctx, cardX, cardY, cardW, cardH, 30);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(158, 27, 30, 0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, cardX + 12, cardY + 12, cardW - 24, cardH - 24, 22);
  ctx.stroke();

  let cy = cardY + 46;

  // Rank badge (optional)
  if (fortune.rank) {
    const isTopRank = fortune.rank === 'Thượng thượng';
    const isMidRank = fortune.rank === 'Trung cát';
    const badgeW = 310;
    const badgeH = 48;
    const badgeX = (W - badgeW) / 2;

    if (isTopRank) {
      const rg = ctx.createLinearGradient(badgeX, cy, badgeX + badgeW, cy);
      rg.addColorStop(0, '#F5D672');
      rg.addColorStop(1, '#DFA32B');
      ctx.fillStyle = rg;
    } else if (isMidRank) {
      ctx.fillStyle = '#E0F5EC';
    } else {
      ctx.fillStyle = '#9E1B1E';
    }
    roundRect(ctx, badgeX, cy, badgeW, badgeH, 24);
    ctx.fill();

    ctx.fillStyle = isTopRank ? '#5E0F12' : isMidRank ? '#145740' : '#FFF6DF';
    ctx.font = '800 24px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(`★ ${fortune.rank.toUpperCase()}`, W / 2, cy + badgeH / 2 + 1);
    cy += badgeH + 26;
  } else {
    cy += 8;
  }

  // Fortune Name (wraps up to 2 lines cleanly)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let nameFs = 54;
  let nameLines: string[] = [];
  for (let fs = 54; fs >= 36; fs -= 2) {
    ctx.font = `800 ${fs}px "Playfair Display", Georgia, serif`;
    const lines = wrapTextLines(ctx, fortune.name, innerW - 12);
    nameFs = fs;
    nameLines = lines;
    if (lines.length <= 2) break;
  }
  const nameLineH = nameFs * 1.18;
  ctx.fillStyle = '#7C1216';
  ctx.font = `800 ${nameFs}px "Playfair Display", Georgia, serif`;
  nameLines.slice(0, 2).forEach((line, i) => {
    const out = i === 1 && nameLines.length > 2 ? truncateText(ctx, line + '…', innerW - 12) : line;
    ctx.fillText(out, W / 2, cy + nameFs * 0.5 + i * nameLineH);
  });
  cy += Math.min(2, nameLines.length) * nameLineH + 26;

  // 2-line Poem box
  if (fortune.poem) {
    const poemLines = fortune.poem.split('\n').map((l) => l.trim()).filter(Boolean);
    const wrappedPoem = poemLines.flatMap((l) => {
      ctx.font = 'italic 600 28px "Playfair Display", Georgia, serif';
      return wrapTextLines(ctx, l, innerW - 56);
    });
    const poemLineH = 40;
    const poemBoxH = Math.max(106, wrappedPoem.length * poemLineH + 40);
    ctx.fillStyle = '#FBF2DC';
    roundRect(ctx, innerX, cy, innerW, poemBoxH, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 151, 46, 0.55)';
    ctx.lineWidth = 2;
    roundRect(ctx, innerX, cy, innerW, poemBoxH, 18);
    ctx.stroke();

    ctx.fillStyle = '#704B0B';
    ctx.font = 'italic 600 28px "Playfair Display", Georgia, serif';
    const pStartY = cy + (poemBoxH - (wrappedPoem.length - 1) * poemLineH) / 2;
    wrappedPoem.forEach((line, i) => {
      ctx.fillText(line, W / 2, pStartY + i * poemLineH);
    });
    cy += poemBoxH + 26;
  }

  // 3 compact Stat gauges
  const statItems = [
    { label: 'TIỀN', val: fortune.stats.money, color: '#C9972E' },
    { label: 'TÌNH', val: fortune.stats.love, color: '#C0465E' },
    { label: 'SỨC KHỎE', val: fortune.stats.health, color: '#1F7A5C' },
  ];
  const statGap = 18;
  const statW = (innerW - statGap * 2) / 3;
  const statH = 86;
  statItems.forEach((st, idx) => {
    const sx = innerX + idx * (statW + statGap);
    ctx.fillStyle = '#FCF6E8';
    roundRect(ctx, sx, cy, statW, statH, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201, 151, 46, 0.36)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, sx, cy, statW, statH, 14);
    ctx.stroke();

    ctx.fillStyle = '#5E0F12';
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(st.label, sx + statW / 2, cy + 28);

    const barX = sx + 22;
    const barW = statW - 44;
    const barY = cy + 52;
    ctx.fillStyle = 'rgba(140, 98, 20, 0.16)';
    roundRect(ctx, barX, barY, barW, 12, 6);
    ctx.fill();
    ctx.fillStyle = st.color;
    roundRect(ctx, barX, barY, Math.max(14, (barW * Math.min(5, Math.max(1, st.val))) / 5), 12, 6);
    ctx.fill();
  });
  cy += statH + 28;

  // Determine highlighted reading blocks (love + money from server, or verdict + advice fallback)
  const loveSec = fortune.reading?.sections.find((s) => s.key === 'love');
  const moneySec = fortune.reading?.sections.find((s) => s.key === 'money');
  const contentBlocks: Array<{ title: string; text: string; accent: string; bg: string }> = [];
  if (loveSec) {
    contentBlocks.push({ title: loveSec.title, text: loveSec.text, accent: '#C0465E', bg: '#FEF1F4' });
  }
  if (moneySec) {
    contentBlocks.push({ title: moneySec.title, text: moneySec.text, accent: '#8C6214', bg: '#FDF5DF' });
  }
  if (contentBlocks.length === 0) {
    contentBlocks.push({ title: 'Lời phán', text: fortune.verdict, accent: '#9E1B1E', bg: '#FEF4F2' });
    contentBlocks.push({ title: 'Lời khuyên', text: fortune.advice, accent: '#8C6214', bg: '#FDF5DF' });
  }

  const lucky = fortune.reading?.lucky;
  const luckyBoxH = lucky ? 248 : 0;
  const reservedBottom = 42 + (lucky ? luckyBoxH + 24 : 0);
  const availForBlocks = cardBottom - cy - reservedBottom;
  const blockGap = 20;
  const eachBlockH = Math.max(
    140,
    Math.floor((availForBlocks - blockGap * (contentBlocks.length - 1)) / contentBlocks.length)
  );

  contentBlocks.forEach((blk) => {
    ctx.fillStyle = blk.bg;
    roundRect(ctx, innerX, cy, innerW, eachBlockH, 20);
    ctx.fill();
    ctx.strokeStyle = `${blk.accent}55`;
    ctx.lineWidth = 2;
    roundRect(ctx, innerX, cy, innerW, eachBlockH, 20);
    ctx.stroke();

    // Accent strip
    ctx.fillStyle = blk.accent;
    roundRect(ctx, innerX + 20, cy + 22, 8, eachBlockH - 44, 4);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = blk.accent;
    ctx.font = '800 24px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText(blk.title.toUpperCase(), innerX + 44, cy + 22);

    const textMaxW = innerW - 72;
    const textMaxH = eachBlockH - 76;
    const fitted = fitWrappedBlock(
      ctx,
      blk.text,
      textMaxW,
      textMaxH,
      25,
      16,
      (fs) => `500 ${fs}px "Be Vietnam Pro", system-ui, sans-serif`
    );
    ctx.fillStyle = '#241715';
    ctx.font = `500 ${fitted.fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
    fitted.lines.forEach((line, li) => {
      ctx.fillText(line, innerX + 44, cy + 60 + li * fitted.lineHeight);
    });

    cy += eachBlockH + blockGap;
  });

  // Lucky 2027 Box
  if (lucky) {
    const lBoxY = cardBottom - 42 - luckyBoxH;
    const lGrad = ctx.createLinearGradient(innerX, lBoxY, innerX + innerW, lBoxY + luckyBoxH);
    lGrad.addColorStop(0, '#FFF8DC');
    lGrad.addColorStop(1, '#F6E09B');
    ctx.fillStyle = lGrad;
    roundRect(ctx, innerX, lBoxY, innerW, luckyBoxH, 22);
    ctx.fill();
    ctx.strokeStyle = '#B2801F';
    ctx.lineWidth = 2.5;
    roundRect(ctx, innerX, lBoxY, innerW, luckyBoxH, 22);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5E0F12';
    ctx.font = '800 24px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('—  VẬN MAY 2027  —', W / 2, lBoxY + 36);

    const rows: Array<[string, string]> = [
      ['Màu hợp', lucky.colors.join(', ')],
      ['Số may mắn', lucky.numbers.join(' · ')],
      ['Tuổi quý nhân', lucky.friends.join(', ')],
      ['Tháng đỏ (âm)', lucky.goodMonths.map((m) => `T${m}`).join(', ')],
      ['Nên chậm lại (âm)', `Tháng ${lucky.carefulMonth}`],
    ];

    const gridCols = 2;
    const colW = (innerW - 60) / gridCols;
    rows.forEach(([k, v], i) => {
      const isLastSingle = i === rows.length - 1;
      const col = isLastSingle ? 0 : i % gridCols;
      const row = Math.floor(i / gridCols);
      const rx = innerX + 30 + col * colW;
      const ry = lBoxY + 84 + row * 56;
      const maxValW = isLastSingle ? innerW - 60 : colW - 18;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#704B0B';
      ctx.font = '700 17px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(k.toUpperCase(), rx, ry);

      ctx.fillStyle = '#231512';
      ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.fillText(truncateText(ctx, v, maxValW), rx, ry + 26);
    });
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(246, 229, 184, 0.45)';
  ctx.fillRect(260, 1756, W - 520, 2);

  ctx.fillStyle = '#F6E5B8';
  ctx.font = '700 28px "Playfair Display", Georgia, serif';
  ctx.fillText('Chúc năm mới vạn sự như ý!', W / 2, 1804);

  ctx.fillStyle = 'rgba(246, 229, 184, 0.75)';
  ctx.font = '500 20px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText('Xin xăm cả nhà  ·  Quẻ đầu xuân 2027', W / 2, 1844);
}
