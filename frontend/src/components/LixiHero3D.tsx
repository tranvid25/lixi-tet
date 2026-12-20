import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface LixiCoin3DProps {
  size?: number;
}

function createCoinFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(104, 88, 12, 128, 128, 128);
    grad.addColorStop(0, '#DF3539');
    grad.addColorStop(0.55, '#A1181C');
    grad.addColorStop(1, '#5A0A0D');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(128, 128, 126, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#F7DC88';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#E5BC52';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#FFE99D';
    ctx.font = '800 124px "Playfair Display", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('福', 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const LixiCoin3D: React.FC<LixiCoin3DProps> = ({ size = 148 }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || typeof window === 'undefined') return;
    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(size, size);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(0, 0, 4.35);

    scene.add(new THREE.HemisphereLight(0xfff4d6, 0x701115, 1.2));
    const key = new THREE.DirectionalLight(0xffe7a8, 2.5);
    key.position.set(2.8, 3.6, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff9f68, 1.3);
    rim.position.set(-3, -2, -2);
    scene.add(rim);

    const faceTex = createCoinFaceTexture();
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xeac052,
      metalness: 0.94,
      roughness: 0.2,
    });
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: faceTex,
      roughness: 0.24,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.14,
    });

    const coinGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.22, 56);
    const faceGeo = new THREE.CircleGeometry(1.09, 56);
    const rimGeo = new THREE.TorusGeometry(1.18, 0.085, 18, 56);

    const group = new THREE.Group();
    const coin = new THREE.Mesh(coinGeo, goldMat);
    coin.rotation.x = Math.PI / 2;

    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = 0.115;

    const backFace = new THREE.Mesh(faceGeo, faceMat);
    backFace.rotation.y = Math.PI;
    backFace.position.z = -0.115;

    const frontRim = new THREE.Mesh(rimGeo, goldMat);
    frontRim.position.z = 0.09;
    const backRim = new THREE.Mesh(rimGeo, goldMat);
    backRim.position.z = -0.09;

    group.add(coin, frontFace, backFace, frontRim, backRim);
    scene.add(group);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      if (!prefersReduced) {
        group.rotation.y = t * 0.85;
        group.rotation.x = Math.sin(t * 1.1) * 0.16;
        group.position.y = Math.sin(t * 1.8) * 0.07;
      } else {
        group.rotation.y = 0.28;
      }
      renderer.render(scene, camera);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(animate);
      }
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      coinGeo.dispose();
      faceGeo.dispose();
      rimGeo.dispose();
      goldMat.dispose();
      faceMat.dispose();
      faceTex.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size]);

  if (fallback) {
    return (
      <div
        className="envelope-seal"
        style={{ width: size * 0.6, height: size * 0.6, fontSize: size * 0.28, margin: '0 auto' }}
      >
        福
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      style={{ width: size, height: size, margin: '0 auto' }}
      aria-hidden="true"
    />
  );
};
