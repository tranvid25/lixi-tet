import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import * as THREE from 'three';
import {
  canvasTexture,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  raysTexture,
  seg,
  softDotTexture,
  startFx,
} from './fx3d.ts';

interface RevealBurstProps {
  /** 0.35 (quẻ thường) → 1 (quẻ thượng thượng): quyết định số hạt, tia sáng, vòng sóng. */
  intensity: number;
  onDone: () => void;
}

const CARD_W = 2.6;
const CARD_H = 3.6;
const T_CRACK = 1.05;
const T_END = 2.7;

function sealTexture(): THREE.CanvasTexture {
  return canvasTexture(512, 720, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#D4343A');
    bg.addColorStop(0.55, '#A3191E');
    bg.addColorStop(1, '#6E0E12');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 34);
    ctx.fill();

    ctx.strokeStyle = '#E9C25E';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(22, 22, w - 44, h - 44, 24);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(40, 40, w - 80, h - 80, 16);
    ctx.stroke();

    const gold = ctx.createLinearGradient(0, h * 0.28, 0, h * 0.62);
    gold.addColorStop(0, '#FFF1B8');
    gold.addColorStop(1, '#D9A82F');
    ctx.fillStyle = gold;
    ctx.font = '800 300px "Playfair Display", "Noto Serif CJK SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', w / 2, h * 0.47);

    ctx.fillStyle = '#FFE9B0';
    ctx.font = '700 38px "Playfair Display", Georgia, serif';
    ctx.fillText('QUẺ ĐẦU XUÂN', w / 2, h * 0.8);
  });
}

export const RevealBurst3D: React.FC<RevealBurstProps> = ({ intensity, onDone }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<() => void>(() => {});
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const level = Math.min(1, Math.max(0.35, intensity));

    cancelRef.current = startFx(
      root,
      ({ scene, visible }) => {
        const disposables: Array<{ dispose(): void }> = [];
        const own = <T extends { dispose(): void }>(item: T): T => {
          disposables.push(item);
          return item;
        };
        const dot = own(softDotTexture());

        const fit = Math.min(1, (visible.width * 0.66) / CARD_W, (visible.height * 0.62) / CARD_H);
        const stage = new THREE.Group();
        stage.scale.setScalar(fit);
        scene.add(stage);

        // Thẻ niêm phong gồm hai nửa, mỗi nửa dùng một nửa tấm ảnh
        const tex = own(sealTexture());
        const makeHalf = (side: -1 | 1) => {
          const t = own(tex.clone());
          t.needsUpdate = true;
          t.repeat.set(0.5, 1);
          t.offset.set(side < 0 ? 0 : 0.5, 0);
          const mat = own(new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }));
          const mesh = new THREE.Mesh(own(new THREE.PlaneGeometry(CARD_W / 2, CARD_H)), mat);
          mesh.position.x = (side * CARD_W) / 4;
          return mesh;
        };
        const card = new THREE.Group();
        const left = makeHalf(-1);
        const right = makeHalf(1);
        card.add(left, right);

        // vết nứt phát sáng giữa thẻ
        const crackMat = own(
          new THREE.MeshBasicMaterial({
            map: dot,
            color: 0xffe9a6,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const crack = new THREE.Mesh(own(new THREE.PlaneGeometry(0.5, CARD_H * 1.05)), crackMat);
        crack.position.z = 0.03;
        card.add(crack);
        stage.add(card);

        // quầng sáng + tia sáng phía sau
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
        glow.position.z = -0.2;
        stage.add(glow);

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
        rays.position.z = -0.1;
        stage.add(rays);

        // vòng sóng: quẻ càng đẹp càng nhiều vòng
        const ringCount = level >= 0.95 ? 2 : level >= 0.7 ? 1 : 0;
        const ringGeo = own(new THREE.RingGeometry(0.92, 1, 72));
        const rings = Array.from({ length: ringCount }, () => {
          const m = own(
            new THREE.MeshBasicMaterial({
              color: 0xffe08a,
              transparent: true,
              opacity: 0,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          const mesh = new THREE.Mesh(ringGeo, m);
          mesh.position.z = 0.05;
          stage.add(mesh);
          return mesh;
        });

        // hạt vàng bắn ra
        const count = Math.round(70 + 150 * level);
        const pos = new Float32Array(count * 3);
        const col = new Float32Array(count * 3);
        const vel = new Float32Array(count * 3);
        const palette = [
          [1, 0.86, 0.42],
          [1, 0.68, 0.28],
          [1, 0.42, 0.34],
          [1, 0.95, 0.8],
        ];
        for (let i = 0; i < count; i++) {
          const a = Math.random() * Math.PI * 2;
          const speed = (1.6 + Math.random() * 4.2) * (0.75 + level * 0.5);
          vel[i * 3] = Math.cos(a) * speed;
          vel[i * 3 + 1] = Math.sin(a) * speed + 1.2;
          vel[i * 3 + 2] = (Math.random() - 0.3) * 2.5;
          const c = palette[i % palette.length];
          col.set(c, i * 3);
        }
        const pGeo = own(new THREE.BufferGeometry());
        const posAttr = new THREE.BufferAttribute(pos, 3);
        pGeo.setAttribute('position', posAttr);
        pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        const pMat = own(
          new THREE.PointsMaterial({
            size: 0.2,
            map: dot,
            vertexColors: true,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        const points = new THREE.Points(pGeo, pMat);
        points.frustumCulled = false;
        stage.add(points);

        let launched = false;

        return {
          update(t, dt) {
            // nền tối đỏ nổi lên rồi tan đi để lộ quẻ đã hiện sẵn phía dưới
            if (backdropRef.current) {
              const fadeIn = seg(t, 0, 0.35);
              const fadeOut = seg(t, T_CRACK + 0.35, T_END - 0.35);
              backdropRef.current.style.opacity = String(fadeIn * (1 - fadeOut));
            }

            // 0 → 0.45s: thẻ bật lên; 0.5 → 1.05s: rung mạnh dần
            const pop = easeOutBack(seg(t, 0, 0.45));
            const tension = Math.pow(seg(t, 0.5, T_CRACK), 2);
            const burst = seg(t, T_CRACK, T_CRACK + 0.5);
            card.scale.setScalar(0.55 + 0.45 * pop + 0.1 * Math.sin(burst * Math.PI));
            if (t < T_CRACK) {
              card.position.y = Math.sin(t * 3.2) * 0.05;
              card.position.x = Math.sin(t * 61) * 0.07 * tension;
              card.rotation.z = Math.sin(t * 47) * 0.06 * tension;
            }
            crackMat.opacity = t < T_CRACK ? tension : 1 - seg(t, T_CRACK, T_CRACK + 0.3);

            // 1.05s: thẻ nứt đôi, hai nửa bay ra và rơi
            const split = easeInCubic(seg(t, T_CRACK, T_CRACK + 0.65));
            left.position.x = -CARD_W / 4 - split * 3.2;
            right.position.x = CARD_W / 4 + split * 3.2;
            left.position.y = right.position.y = -split * 2.2;
            left.rotation.z = split * 0.9;
            right.rotation.z = -split * 0.9;
            left.rotation.y = -split * 1.1;
            right.rotation.y = split * 1.1;
            (left.material as THREE.MeshBasicMaterial).opacity = (right.material as THREE.MeshBasicMaterial).opacity =
              1 - seg(t, T_CRACK + 0.25, T_CRACK + 0.65);

            // ánh sáng bùng ra
            const flash = easeOutCubic(burst);
            const fade = 1 - seg(t, T_CRACK + 0.5, T_END - 0.2);
            glow.scale.setScalar(2 + flash * (5 + 4 * level));
            glowMat.opacity = t < T_CRACK ? tension * 0.45 : flash * fade * 0.7;
            const rayScale = 2.5 + flash * (4.5 + 3 * level);
            rays.scale.setScalar(rayScale);
            rays.rotation.z = t * 0.5;
            rayMat.opacity = t < T_CRACK ? 0 : Math.min(1, flash * 1.4) * fade * (0.3 + 0.3 * level);
            rings.forEach((ring, i) => {
              const p = seg(t, T_CRACK + i * 0.18, T_CRACK + i * 0.18 + 0.75);
              ring.scale.setScalar(0.3 + easeOutCubic(p) * (5 + 3 * level));
              (ring.material as THREE.MeshBasicMaterial).opacity = p > 0 ? (1 - p) * 0.85 : 0;
            });

            // hạt vàng
            if (t >= T_CRACK) {
              if (!launched) {
                launched = true;
                pMat.opacity = 1;
              }
              const drag = Math.max(0, 1 - 1.1 * dt);
              for (let i = 0; i < count; i++) {
                vel[i * 3] *= drag;
                vel[i * 3 + 1] = vel[i * 3 + 1] * drag - 3.2 * dt;
                vel[i * 3 + 2] *= drag;
                pos[i * 3] += vel[i * 3] * dt;
                pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
                pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
              }
              posAttr.needsUpdate = true;
              pMat.opacity = 1 - seg(t, T_CRACK + 0.7, T_END - 0.15);
            }

            return t >= T_END;
          },
          dispose() {
            scene.remove(stage);
            disposables.forEach((d) => d.dispose());
          },
        };
      },
      () => doneRef.current()
    );
    return () => cancelRef.current();
  }, [intensity]);

  // đưa ra ngoài cùng của trang: ở trong khung có hiệu ứng chuyển động thì "fixed" bị lệch theo khung
  return createPortal(
    <div
      ref={rootRef}
      aria-hidden="true"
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
          background: 'radial-gradient(ellipse at center, rgba(122,16,20,0.9), rgba(34,3,5,0.95))',
        }}
      />
    </div>,
    document.body
  );
};
