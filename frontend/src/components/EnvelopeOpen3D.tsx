import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import { formatVnd } from '../utils/format.ts';
import {
  canvasTexture,
  easeOutBack,
  easeOutCubic,
  raysTexture,
  seg,
  softDotTexture,
  startFx,
} from './fx3d.ts';

interface EnvelopeOpenProps {
  amount: number;
  /** 0.5 (bao thường) → 1 (bao trúng to): số đồng xu, tia sáng, vòng sóng. */
  intensity: number;
  jackpot?: boolean;
  onDone: () => void;
}

const W = 2.2;
const H = 3.0;
const FLAP = 1.15;
const T_OPEN = 1.0;
const T_COUNT_FROM = 1.35;
const T_COUNT_TO = 2.55;
const T_END = 3.9;

function envelopeTexture(): THREE.CanvasTexture {
  return canvasTexture(440, 600, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#D93B3F');
    bg.addColorStop(1, '#8E1115');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 26);
    ctx.fill();
    ctx.strokeStyle = '#EBC560';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(16, 16, w - 32, h - 32, 18);
    ctx.stroke();
    const seal = ctx.createRadialGradient(w / 2 - 20, h * 0.66 - 20, 6, w / 2, h * 0.66, 78);
    seal.addColorStop(0, '#FFF1B8');
    seal.addColorStop(1, '#D4A02C');
    ctx.fillStyle = seal;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.66, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9A1519';
    ctx.font = '800 92px "Playfair Display", "Noto Serif CJK SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', w / 2, h * 0.67);
  });
}

function noteTexture(): THREE.CanvasTexture {
  return canvasTexture(360, 440, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#FFF8E1');
    bg.addColorStop(1, '#F6E0A0');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = '#C9972E';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(12, 12, w - 24, h - 24, 10);
    ctx.stroke();
    ctx.fillStyle = '#B0191D';
    ctx.font = '800 120px "Playfair Display", "Noto Serif CJK SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', w / 2, h * 0.46);
  });
}

export const EnvelopeOpen3D: React.FC<EnvelopeOpenProps> = ({ amount, intensity, jackpot = false, onDone }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const amountRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<() => void>(() => {});
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const level = Math.min(1, Math.max(0.5, intensity));

    cancelRef.current = startFx(
      root,
      ({ scene, visible }) => {
        const disposables: Array<{ dispose(): void }> = [];
        const own = <T extends { dispose(): void }>(item: T): T => {
          disposables.push(item);
          return item;
        };
        const dot = own(softDotTexture());

        scene.add(new THREE.AmbientLight(0xfff1d6, 1.6));
        const sun = new THREE.DirectionalLight(0xffe6a8, 2.6);
        sun.position.set(2, 4, 6);
        scene.add(sun);

        const fit = Math.min(1, (visible.width * 0.56) / W, (visible.height * 0.4) / H);
        const stageY = visible.height * 0.1;
        const stage = new THREE.Group();
        stage.scale.setScalar(fit);
        stage.position.y = stageY;
        scene.add(stage);

        // chữ số tiền nằm ngay dưới bao
        if (textRef.current) {
          const bottom = stageY - (H / 2) * fit;
          textRef.current.style.top = `${(0.5 - bottom / visible.height) * 100 + 3}%`;
        }

        // tia sáng + quầng sáng phía sau
        const rayMat = own(
          new THREE.MeshBasicMaterial({
            map: own(raysTexture()),
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const rays = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), rayMat);
        rays.position.z = -0.6;
        stage.add(rays);
        const glowMat = own(
          new THREE.MeshBasicMaterial({
            map: dot,
            color: 0xffd36b,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const glow = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), glowMat);
        glow.position.z = -0.55;
        stage.add(glow);

        const envelope = new THREE.Group();
        stage.add(envelope);

        const bodyTex = own(envelopeTexture());
        const front = new THREE.Mesh(
          own(new THREE.PlaneGeometry(W, H)),
          own(new THREE.MeshStandardMaterial({ map: bodyTex, roughness: 0.38, metalness: 0.12, alphaTest: 0.5 }))
        );
        front.position.z = 0.04;
        const back = new THREE.Mesh(
          own(new THREE.PlaneGeometry(W, H)),
          own(new THREE.MeshStandardMaterial({ map: bodyTex, color: 0x7a7a7a, roughness: 0.6, alphaTest: 0.5 }))
        );
        back.position.z = -0.06;
        envelope.add(back, front);

        // tờ lì xì rút lên từ trong bao
        const note = new THREE.Mesh(
          own(new THREE.PlaneGeometry(W * 0.8, H * 0.66)),
          own(new THREE.MeshStandardMaterial({ map: own(noteTexture()), roughness: 0.5, transparent: true }))
        );
        note.position.set(0, -0.2, 0);
        envelope.add(note);

        // nắp bao: xoay quanh mép trên
        const flapShape = new THREE.Shape();
        flapShape.moveTo(-W / 2, 0);
        flapShape.lineTo(W / 2, 0);
        flapShape.lineTo(0, -FLAP);
        flapShape.closePath();
        const flapPivot = new THREE.Group();
        flapPivot.position.set(0, H / 2, 0.06);
        const flapMat = own(
          new THREE.MeshStandardMaterial({ color: 0xb21c21, roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide })
        );
        flapPivot.add(new THREE.Mesh(own(new THREE.ShapeGeometry(flapShape)), flapMat));
        envelope.add(flapPivot);

        // đồng xu vàng bắn ra
        const coinCount = Math.round(26 + 44 * level);
        const coinGeo = own(new THREE.CylinderGeometry(0.13, 0.13, 0.035, 18));
        coinGeo.rotateX(Math.PI / 2);
        const coinMat = own(new THREE.MeshStandardMaterial({ color: 0xf0c04a, roughness: 0.25, metalness: 0.9 }));
        const coins = new THREE.InstancedMesh(coinGeo, coinMat, coinCount);
        coins.frustumCulled = false;
        coins.visible = false;
        stage.add(coins);
        const cPos = new Float32Array(coinCount * 3);
        const cVel = new Float32Array(coinCount * 3);
        const cRot = new Float32Array(coinCount * 3);
        const cSpin = new Float32Array(coinCount * 3);
        const cSize = new Float32Array(coinCount);
        for (let i = 0; i < coinCount; i++) {
          const spread = (Math.random() - 0.5) * 2.6;
          cVel[i * 3] = spread * (0.8 + level * 0.5);
          cVel[i * 3 + 1] = 3.2 + Math.random() * 3.4 * (0.8 + level * 0.4);
          cVel[i * 3 + 2] = Math.random() * 1.8;
          cSpin.set([Math.random() * 9, Math.random() * 9, Math.random() * 9], i * 3);
          cSize[i] = 0.7 + Math.random() * 0.7;
        }
        const dummy = new THREE.Object3D();

        // vòng sóng khi trúng to
        const ringMat = own(
          new THREE.MeshBasicMaterial({
            color: 0xffe08a,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const ring = new THREE.Mesh(own(new THREE.RingGeometry(0.92, 1, 72)), ringMat);
        ring.position.set(0, H / 2, 0.2);
        stage.add(ring);

        let coinsLaunched = false;

        return {
          update(t, dt) {
            const fadeOut = seg(t, T_END - 0.45, T_END);
            const visibleAmt = seg(t, 0, 0.3) * (1 - fadeOut);
            if (backdropRef.current) backdropRef.current.style.opacity = String(visibleAmt);
            if (textRef.current) textRef.current.style.opacity = String(seg(t, 1.2, 1.5) * (1 - fadeOut));
            if (amountRef.current) {
              const p = easeOutCubic(seg(t, T_COUNT_FROM, T_COUNT_TO));
              amountRef.current.textContent = formatVnd(p >= 1 ? amount : Math.round((amount * p) / 1000) * 1000);
            }

            // 0 → 0.5s: bao rơi xuống; 0.5 → 1s: rung
            const drop = seg(t, 0, 0.55);
            envelope.position.y = (1 - easeOutBack(drop)) * 5.5;
            const shake = Math.sin(seg(t, 0.55, T_OPEN) * Math.PI);
            envelope.rotation.z = Math.sin(t * 46) * 0.09 * shake + (1 - drop) * -0.35;
            envelope.scale.setScalar(1 + 0.06 * shake);

            // mở nắp
            flapPivot.rotation.x = Math.PI * 0.93 * easeOutBack(seg(t, T_OPEN, T_OPEN + 0.42));

            // rút tờ lì xì lên
            const rise = easeOutCubic(seg(t, T_OPEN + 0.25, T_OPEN + 0.95));
            note.position.y = -0.2 + rise * (H * 0.5 + 0.25);
            note.position.z = 0.02 * rise;
            (note.material as THREE.MeshStandardMaterial).opacity = 1 - seg(t, T_END - 1.1, T_END - 0.5);

            // ánh sáng
            const lit = easeOutCubic(seg(t, T_OPEN, T_OPEN + 0.6)) * (1 - fadeOut);
            glow.scale.setScalar(5 + lit * 3);
            glowMat.opacity = lit * 0.75;
            rays.scale.setScalar(6 + lit * (3 + 3 * level));
            rays.rotation.z = t * 0.45;
            rayMat.opacity = lit * (0.25 + 0.4 * level);
            if (jackpot) {
              const rp = seg(t, T_OPEN + 0.1, T_OPEN + 0.9);
              ring.scale.setScalar(0.4 + easeOutCubic(rp) * 6);
              ringMat.opacity = rp > 0 ? (1 - rp) * 0.9 : 0;
            }

            // đồng xu
            if (t >= T_OPEN + 0.1) {
              if (!coinsLaunched) {
                coinsLaunched = true;
                coins.visible = true;
                for (let i = 0; i < coinCount; i++) cPos.set([0, H / 2 - 0.2, 0.15], i * 3);
              }
              const shrink = 1 - seg(t, T_END - 1.2, T_END - 0.6);
              for (let i = 0; i < coinCount; i++) {
                cVel[i * 3 + 1] -= 7.5 * dt;
                cPos[i * 3] += cVel[i * 3] * dt;
                cPos[i * 3 + 1] += cVel[i * 3 + 1] * dt;
                cPos[i * 3 + 2] += cVel[i * 3 + 2] * dt;
                cRot[i * 3] += cSpin[i * 3] * dt;
                cRot[i * 3 + 1] += cSpin[i * 3 + 1] * dt;
                dummy.position.set(cPos[i * 3], cPos[i * 3 + 1], cPos[i * 3 + 2]);
                dummy.rotation.set(cRot[i * 3], cRot[i * 3 + 1], 0);
                dummy.scale.setScalar(cSize[i] * shrink);
                dummy.updateMatrix();
                coins.setMatrixAt(i, dummy.matrix);
              }
              coins.instanceMatrix.needsUpdate = true;
            }

            return t >= T_END;
          },
          dispose() {
            scene.remove(stage);
            coins.dispose();
            disposables.forEach((d) => d.dispose());
          },
        };
      },
      () => doneRef.current()
    );
    return () => cancelRef.current();
  }, [intensity, amount, jackpot]);

  // đưa ra ngoài cùng của trang: ở trong khung có hiệu ứng chuyển động thì "fixed" bị lệch theo khung
  return createPortal(
    <div
      ref={rootRef}
      role="status"
      aria-live="polite"
      aria-label={`Bạn bốc được ${formatVnd(amount)}`}
      onClick={() => {
        cancelRef.current();
        doneRef.current();
      }}
      style={{ position: 'fixed', inset: 0, zIndex: 80, cursor: 'pointer', touchAction: 'manipulation' }}
    >
      <div
        ref={backdropRef}
        style={{
          position: 'absolute',
          inset: 0,
          opacity: 0,
          background: 'radial-gradient(ellipse at 50% 40%, rgba(122,16,20,0.9), rgba(34,3,5,0.95))',
        }}
      />
      <div
        ref={textRef}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '66%',
          opacity: 0,
          textAlign: 'center',
          pointerEvents: 'none',
          // đặt sau canvas để chữ luôn nổi lên trên bao và đồng xu
          zIndex: 2,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: '0.16em', color: '#F4D98C', textTransform: 'uppercase' }}>
          {jackpot ? 'Trúng to!' : 'Bạn bốc được'}
        </div>
        <div
          ref={amountRef}
          className="tabular"
          style={{
            marginTop: 4,
            fontSize: 'clamp(30px, 9vw, 46px)',
            fontWeight: 800,
            fontFamily: '"Playfair Display", Georgia, serif',
            color: '#FFE7A0',
            textShadow: '0 2px 14px rgba(0,0,0,0.5), 0 0 24px rgba(255,200,80,0.45)',
          }}
        >
          {formatVnd(0)}
        </div>
        <div style={{ marginTop: 6, fontSize: 12, color: 'rgba(255,240,205,0.7)' }}>Chạm để đóng</div>
      </div>
    </div>,
    document.body
  );
};
