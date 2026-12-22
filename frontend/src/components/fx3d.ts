// Phần dùng chung cho các hiệu ứng 3D ngắn (lật quẻ, mở bao lì xì): canvas trong suốt phủ cả màn hình,
// chạy theo đồng hồ thật (máy chậm thì rớt khung hình chứ không kéo dài thời gian), xong thì dọn sạch.
import * as THREE from 'three';

export function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Tiến độ 0→1 của đoạn [from, to] giây. */
export const seg = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));
export const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
export const easeInCubic = (p: number) => p * p * p;
export const easeOutBack = (p: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

export function canvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Chấm sáng mềm dùng cho hạt lấp lánh. */
export function softDotTexture(): THREE.CanvasTexture {
  return canvasTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

/** Các tia sáng toả ra từ tâm. */
export function raysTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 512, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const rays = 16;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const half = (Math.PI / rays) * 0.42;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
      g.addColorStop(0, 'rgba(255,236,170,0.95)');
      g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, cx, a - half, a + half);
      ctx.closePath();
      ctx.fill();
    }
  });
}

export interface FxContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** Cạnh ngắn nhất của vùng nhìn thấy tại z=0 (đơn vị thế giới), để dựng cảnh vừa màn hình. */
  visible: { width: number; height: number };
}

export interface FxScene {
  /** Gọi mỗi khung hình với số giây đã trôi qua; trả về true khi đã diễn xong. */
  update(t: number, dt: number): boolean;
  dispose(): void;
}

/**
 * Chạy một hiệu ứng trong `container`. Trả về hàm huỷ. `onDone` được gọi đúng một lần
 * (kể cả khi WebGL không dùng được, lúc đó gọi ngay).
 */
export function startFx(
  container: HTMLElement,
  build: (fx: FxContext) => FxScene,
  onDone: () => void
): () => void {
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    onDone();
  };

  if (!canUseWebGL() || prefersReducedMotion()) {
    finish();
    return () => {};
  }

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    finish();
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const visible = { width: 1, height: 1 };

  const resize = () => {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Màn dọc hẹp thì lùi camera ra để bề ngang tối thiểu luôn đủ chỗ cho thẻ/bao.
    const halfTan = Math.tan((camera.fov * Math.PI) / 360);
    const dist = Math.max(7, 4.2 / (2 * halfTan * camera.aspect));
    camera.position.set(0, 0, dist);
    camera.updateProjectionMatrix();
    visible.height = 2 * halfTan * dist;
    visible.width = visible.height * camera.aspect;
  };
  resize();
  window.addEventListener('resize', resize);

  let fx: FxScene;
  try {
    fx = build({ scene, camera, renderer, visible });
  } catch {
    window.removeEventListener('resize', resize);
    renderer.dispose();
    canvas.remove();
    finish();
    return () => {};
  }

  let raf = 0;
  let last = performance.now();
  const t0 = last;
  const cleanup = () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', onLost);
    fx.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
  const onLost = (e: Event) => {
    e.preventDefault();
    cleanup();
    finish();
  };
  canvas.addEventListener('webglcontextlost', onLost);

  const loop = () => {
    const now = performance.now();
    const done = fx.update((now - t0) / 1000, Math.min(0.05, (now - last) / 1000));
    last = now;
    renderer.render(scene, camera);
    if (done) {
      cleanup();
      finish();
      return;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return () => {
    if (finished) return;
    finished = true; // huỷ từ bên ngoài: dọn nhưng không gọi onDone
    cleanup();
  };
}
