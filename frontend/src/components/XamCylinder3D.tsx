import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { XamCylinderSvg } from './TetDecor.tsx';

interface XamCylinder3DProps {
  shaking?: boolean;
  drawn?: boolean;
  size?: number;
}

function createMedallionTexture(char: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Ivory parchment circle
    const grad = ctx.createRadialGradient(110, 96, 12, 128, 128, 128);
    grad.addColorStop(0, '#FFFDF4');
    grad.addColorStop(1, '#F3DFA8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.fill();

    // Dashed crimson ring
    ctx.strokeStyle = '#9E1B1E';
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Solid gold outer rim
    ctx.strokeStyle = '#C9972E';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 121, 0, Math.PI * 2);
    ctx.stroke();

    // Calligraphy character
    ctx.fillStyle = '#8F1619';
    ctx.font = '800 132px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(char, 128, 136);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function canUseWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

export const XamCylinder3D: React.FC<XamCylinder3DProps> = ({
  shaking = false,
  drawn = false,
  size = 210,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ shaking, drawn });
  const pointerRef = useRef({ x: 0, y: 0 });
  const [fallback, setFallback] = useState(false);

  stateRef.current = { shaking, drawn };

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined' || !canUseWebGL()) {
      setFallback(true);
      return;
    }

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const width = size;
    const height = Math.round(size * 1.16);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 6.9);
    camera.lookAt(0, 0.15, 0);

    // Festive 3-point lighting
    const hemi = new THREE.HemisphereLight(0xfff4d6, 0x6b1014, 1.15);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe6a8, 2.4);
    keyLight.position.set(3.5, 5.2, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff7759, 1.5);
    rimLight.position.set(-4.0, 2.5, -3.5);
    scene.add(rimLight);

    const goldBounce = new THREE.PointLight(0xffcf60, 1.6, 12);
    goldBounce.position.set(0, 2.4, 2.5);
    scene.add(goldBounce);

    // Materials (lacquer + 24k gold + bamboo)
    const lacquerMat = new THREE.MeshPhysicalMaterial({
      color: 0xa6191e,
      roughness: 0.2,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });

    const innerMat = new THREE.MeshStandardMaterial({
      color: 0x330709,
      roughness: 0.9,
      metalness: 0.05,
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe6b94c,
      roughness: 0.22,
      metalness: 0.92,
    });

    const stickWoodMat = new THREE.MeshStandardMaterial({
      color: 0xe8c474,
      roughness: 0.45,
      metalness: 0.08,
    });

    const luckyStickMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe27a,
      emissive: 0xd99214,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.65,
      clearcoat: 0.8,
    });

    const stickTipMat = new THREE.MeshStandardMaterial({
      color: 0xb81d22,
      roughness: 0.35,
      metalness: 0.1,
    });

    const root = new THREE.Group();
    root.position.y = -0.35;
    scene.add(root);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [
      lacquerMat,
      innerMat,
      goldMat,
      stickWoodMat,
      luckyStickMat,
      stickTipMat,
    ];

    // Cylinder body (slightly tapered bamboo vessel)
    const bodyGeo = new THREE.CylinderGeometry(1.04, 0.88, 2.08, 48, 1, false);
    geometries.push(bodyGeo);
    const bodyMesh = new THREE.Mesh(bodyGeo, lacquerMat);
    root.add(bodyMesh);

    // Dark recessed interior top
    const innerGeo = new THREE.CylinderGeometry(0.94, 0.94, 0.08, 40);
    geometries.push(innerGeo);
    const innerMesh = new THREE.Mesh(innerGeo, innerMat);
    innerMesh.position.y = 1.02;
    root.add(innerMesh);

    // Gold decorative trim rings
    const ringConfigs = [
      { r: 1.035, tube: 0.075, y: 1.01 },
      { r: 1.005, tube: 0.032, y: 0.72 },
      { r: 0.905, tube: 0.032, y: -0.68 },
      { r: 0.885, tube: 0.082, y: -1.0 },
    ];
    for (const rc of ringConfigs) {
      const rg = new THREE.TorusGeometry(rc.r, rc.tube, 18, 56);
      geometries.push(rg);
      const rm = new THREE.Mesh(rg, goldMat);
      rm.rotation.x = Math.PI / 2;
      rm.position.y = rc.y;
      root.add(rm);
    }

    // Center Medallion with CanvasTexture "籤"
    const medallionTex = createMedallionTexture('籤');
    const medallionFaceMat = new THREE.MeshStandardMaterial({
      map: medallionTex,
      roughness: 0.28,
      metalness: 0.18,
    });
    materials.push(medallionFaceMat);

    const medFrameGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.09, 40);
    geometries.push(medFrameGeo);
    const medFrame = new THREE.Mesh(medFrameGeo, goldMat);
    medFrame.rotation.x = Math.PI / 2;
    medFrame.position.set(0, 0.04, 0.96);
    root.add(medFrame);

    const medFaceGeo = new THREE.CircleGeometry(0.44, 40);
    geometries.push(medFaceGeo);
    const medFace = new THREE.Mesh(medFaceGeo, medallionFaceMat);
    medFace.position.set(0, 0.04, 1.01);
    root.add(medFace);

    // 14 Individually modeled bamboo sticks
    interface StickItem {
      group: THREE.Group;
      baseY: number;
      baseRotX: number;
      baseRotZ: number;
      phase: number;
      isLucky: boolean;
    }
    const sticks: StickItem[] = [];
    const stickBodyGeo = new THREE.BoxGeometry(0.11, 1.75, 0.045);
    const stickTipGeo = new THREE.BoxGeometry(0.114, 0.34, 0.048);
    geometries.push(stickBodyGeo, stickTipGeo);

    const stickCount = 14;
    for (let i = 0; i < stickCount; i++) {
      const isLucky = i === 0;
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(stickBodyGeo, isLucky ? luckyStickMat : stickWoodMat);
      const tip = new THREE.Mesh(stickTipGeo, isLucky ? goldMat : stickTipMat);
      tip.position.y = 0.71;
      g.add(shaft, tip);

      const angle = (i / stickCount) * Math.PI * 2;
      const radius = isLucky ? 0 : 0.24 + (i % 3) * 0.2;
      const baseY = isLucky ? 1.15 : 0.88 + (i % 4) * 0.09;
      const baseRotZ = isLucky ? 0 : Math.cos(angle) * (0.14 + (i % 3) * 0.05);
      const baseRotX = isLucky ? 0 : Math.sin(angle) * (0.14 + (i % 2) * 0.05);

      g.position.set(Math.cos(angle) * radius, baseY, Math.sin(angle) * radius);
      g.rotation.set(baseRotX, angle * 0.6, baseRotZ);
      root.add(g);

      sticks.push({ group: g, baseY, baseRotX, baseRotZ, phase: i * 0.7, isLucky });
    }

    // Orbiting golden dust particles
    const particleCount = 46;
    const pPositions = new Float32Array(particleCount * 3);
    const pAngles: Array<{ angle: number; radius: number; y: number; speed: number }> = [];
    for (let i = 0; i < particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 1.45 + Math.random() * 1.15;
      const y = -1.1 + Math.random() * 3.1;
      pPositions[i * 3] = Math.cos(angle) * radius;
      pPositions[i * 3 + 1] = y;
      pPositions[i * 3 + 2] = Math.sin(angle) * radius;
      pAngles.push({ angle, radius, y, speed: 0.22 + Math.random() * 0.45 });
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    geometries.push(particleGeo);

    const particleMat = new THREE.PointsMaterial({
      color: 0xffe48d,
      size: 0.095,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.push(particleMat);

    const dust = new THREE.Points(particleGeo, particleMat);
    scene.add(dust);

    // Tia sáng vàng bắn ra khi thẻ xăm bay lên (chỉ chạy một lần lúc rút xong)
    const sparkCount = 30;
    const sPos = new Float32Array(sparkCount * 3);
    const sVel = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 0.9 + Math.random() * 1.6;
      sVel[i * 3] = Math.cos(a) * speed;
      sVel[i * 3 + 1] = 1.4 + Math.random() * 1.8;
      sVel[i * 3 + 2] = Math.sin(a) * speed * 0.6 + 0.4;
    }
    const sparkGeo = new THREE.BufferGeometry();
    const sparkAttr = new THREE.BufferAttribute(sPos, 3);
    sparkGeo.setAttribute('position', sparkAttr);
    geometries.push(sparkGeo);
    const sparkMat = new THREE.PointsMaterial({
      color: 0xfff0a8,
      size: 0.13,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materials.push(sparkMat);
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    scene.add(sparks);
    let launchT0: number | null = null;
    let lastT = 0;

    // Subtle contact shadow disc
    const shadowGeo = new THREE.CircleGeometry(1.15, 36);
    geometries.push(shadowGeo);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x460b0d,
      transparent: true,
      opacity: 0.22,
    });
    materials.push(shadowMat);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.48;
    scene.add(shadow);

    // Smooth pointer parallax listener
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerRef.current = {
        x: Math.max(-1, Math.min(1, nx)),
        y: Math.max(-1, Math.min(1, ny)),
      };
    };
    const onPointerLeave = () => {
      pointerRef.current = { x: 0, y: 0 };
    };
    container.addEventListener('pointermove', onPointerMove);
    container.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      const { shaking: isShaking, drawn: isDrawn } = stateRef.current;

      if (prefersReduced) {
        root.rotation.set(0.08, 0.15, 0);
      } else if (isShaking) {
        // High-energy 3D bamboo shake
        root.rotation.z = Math.sin(t * 28) * 0.34;
        root.rotation.x = 0.12 + Math.cos(t * 23) * 0.16;
        root.rotation.y = Math.sin(t * 14) * 0.22;
        root.position.y = -0.25 + Math.abs(Math.sin(t * 18)) * 0.28;
        root.position.x = Math.sin(t * 32) * 0.14;
      } else {
        // Silky idle float + pointer parallax
        const targetRotY = pointerRef.current.x * 0.38 + Math.sin(t * 0.7) * 0.14;
        const targetRotX = 0.08 + pointerRef.current.y * 0.18 + Math.cos(t * 0.9) * 0.035;
        root.rotation.y += (targetRotY - root.rotation.y) * 0.08;
        root.rotation.x += (targetRotX - root.rotation.x) * 0.08;
        root.rotation.z *= 0.88;
        root.position.x *= 0.88;
        root.position.y = -0.35 + Math.sin(t * 1.55) * 0.09;
      }

      // Animate sticks rattling & lucky stick rising
      for (const s of sticks) {
        if (isShaking && !prefersReduced) {
          s.group.position.y = s.baseY + Math.abs(Math.sin(t * 26 + s.phase)) * 0.52;
          s.group.rotation.z = s.baseRotZ + Math.sin(t * 30 + s.phase) * 0.16;
        } else if (isDrawn && s.isLucky) {
          // Thẻ xăm may mắn bay vọt lên, xoay hai vòng, nghiêng về phía người xem rồi sáng rực
          if (launchT0 === null) {
            launchT0 = t;
            for (let i = 0; i < sparkCount; i++) sPos.set([0, 0.9, 0.3], i * 3);
          }
          const p = Math.min(1, (t - launchT0) / 1.1);
          const e = 1 - Math.pow(1 - p, 3);
          s.group.position.y = s.baseY + 0.7 * e;
          s.group.rotation.y = e * Math.PI * 4;
          s.group.rotation.x = e * 0.9;
          s.group.rotation.z *= 0.9;
          luckyStickMat.emissiveIntensity = 0.55 + 1.3 * Math.sin(Math.PI * Math.min(1, p * 1.1));
        } else {
          s.group.position.y += (s.baseY - s.group.position.y) * 0.14;
          s.group.rotation.z += (s.baseRotZ - s.group.rotation.z) * 0.14;
        }
      }

      // Orbit golden dust faster while shaking
      if (!prefersReduced) {
        const attr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
        const speedMult = isShaking ? 3.8 : 1.0;
        for (let i = 0; i < particleCount; i++) {
          const info = pAngles[i];
          info.angle += info.speed * 0.014 * speedMult;
          const wobbleY = Math.sin(t * 1.3 + i) * 0.12 + (isShaking ? 0.3 : 0);
          attr.setXYZ(
            i,
            Math.cos(info.angle) * info.radius,
            info.y + wobbleY,
            Math.sin(info.angle) * info.radius
          );
        }
        attr.needsUpdate = true;
      }

      if (launchT0 !== null && !prefersReduced) {
        const dtS = Math.min(0.05, t - lastT);
        const age = t - launchT0;
        for (let i = 0; i < sparkCount; i++) {
          sVel[i * 3 + 1] -= 3.6 * dtS;
          sPos[i * 3] += sVel[i * 3] * dtS;
          sPos[i * 3 + 1] += sVel[i * 3 + 1] * dtS;
          sPos[i * 3 + 2] += sVel[i * 3 + 2] * dtS;
        }
        sparkAttr.needsUpdate = true;
        sparkMat.opacity = Math.max(0, 1 - age / 1.3);
      }
      lastT = t;

      renderer.render(scene, camera);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(animate);
      }
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      medallionTex.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  if (fallback) {
    return <XamCylinderSvg shaking={shaking} drawn={drawn} size={size * 0.85} />;
  }

  return (
    <div
      ref={mountRef}
      style={{
        width: size,
        height: Math.round(size * 1.16),
        display: 'grid',
        placeItems: 'center',
        margin: '0 auto',
        touchAction: 'manipulation',
      }}
      role="img"
      aria-label="Ống xăm Tết 3D tương tác"
    />
  );
};
