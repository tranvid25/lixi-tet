const MUTE_KEY = 'xinxam_sound_muted';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || isSoundMuted()) return null;
  const Ctor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sine'
): void {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

/** Tiếng lắc ống tre cạch cạch nhẹ. */
export function playShakeSound(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const hits = [0, 0.13, 0.25, 0.4, 0.54, 0.68, 0.84];
  hits.forEach((offset, i) => {
    const base = 360 + (i % 3) * 85;
    playTone(ctx, base, offset, 0.055, 0.09, 'triangle');
    playTone(ctx, base * 1.9, offset + 0.008, 0.03, 0.035, 'square');
  });
}

/** Tiếng chuông ngũ cung êm khi mở quẻ hoặc bao lì xì. */
export function playRevealSound(): void {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.38, 0.075, 'sine'); // C5
  playTone(ctx, 659.25, 0.08, 0.42, 0.07, 'sine'); // E5
  playTone(ctx, 783.99, 0.16, 0.55, 0.06, 'sine'); // G5
}
