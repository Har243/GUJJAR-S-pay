import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EMBLEM_POLYGON_3D } from '../../assets/emblemPath';
import { THEMES } from '../../lib/themes';
import type { ThemeId } from '../../types/app';
import { EmblemMark } from '../EmblemMark';

interface Emblem3DProps {
  themeId: ThemeId;
  size?: number;
  interactive?: boolean;
  rings?: boolean;
  spinBoost?: number;
  enabled?: boolean;
  className?: string;
}

export function Emblem3D({
  themeId,
  size = 180,
  interactive = true,
  rings = true,
  spinBoost = 0,
  enabled = true,
  className = '',
}: Emblem3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);
  const targetRotRef = useRef({ x: 0.08, y: 0 });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const matRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const ring1MatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const ring2MatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const particleMatRef = useRef<THREE.PointsMaterial | null>(null);
  const lightRef = useRef<THREE.PointLight | null>(null);
  const spinVelRef = useRef(0);

  useEffect(() => {
    if (spinBoost > 0) {
      spinVelRef.current = 0.24;
    }
  }, [spinBoost]);

  // Update theme colors smoothly without rebuilding WebGL context
  useEffect(() => {
    const t = THEMES[themeId] || THEMES['obsidian-gold'];
    if (matRef.current) {
      matRef.current.color.setHex(t.metalHex);
      matRef.current.emissive.setHex(t.metalHex);
    }
    if (ring1MatRef.current) ring1MatRef.current.color.setHex(t.rimHex);
    if (ring2MatRef.current) ring2MatRef.current.color.setHex(t.metalHex);
    if (particleMatRef.current) particleMatRef.current.color.setHex(t.rimHex);
    if (lightRef.current) lightRef.current.color.setHex(t.rimHex);
  }, [themeId]);

  useEffect(() => {
    if (!enabled) {
      setFallback(true);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setFallback(true);
      return;
    }

    const host = containerRef.current;
    if (!host) return;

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
    setFallback(false);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0, 0, 5.2);

    const theme = THEMES[themeId] || THEMES['obsidian-gold'];

    // Build real extruded 3D geometry from the user's actual emblem silhouette
    const shape = new THREE.Shape();
    EMBLEM_POLYGON_3D.forEach(([x, y], idx) => {
      if (idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
    shape.closePath();

    const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.095,
      bevelSize: 0.045,
      bevelSegments: 5,
      curveSegments: 16,
    });
    extrudeGeo.center();

    const emblemMat = new THREE.MeshStandardMaterial({
      color: theme.metalHex,
      metalness: 0.92,
      roughness: 0.18,
      emissive: theme.metalHex,
      emissiveIntensity: 0.14,
    });
    matRef.current = emblemMat;

    const emblemMesh = new THREE.Mesh(extrudeGeo, emblemMat);
    const pivot = new THREE.Group();
    pivot.add(emblemMesh);

    // Subtle dark obsidian backing halo plate for depth
    const coreGlowGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.04, 48);
    coreGlowGeo.rotateX(Math.PI / 2);
    const coreGlowMat = new THREE.MeshBasicMaterial({
      color: 0x050608,
      transparent: true,
      opacity: 0.18,
    });
    const backDisc = new THREE.Mesh(coreGlowGeo, coreGlowMat);
    backDisc.position.z = -0.34;
    pivot.add(backDisc);

    // Dual counter-rotating metallic orbit rings
    const ringGroup = new THREE.Group();
    if (rings) {
      const r1Geo = new THREE.TorusGeometry(1.36, 0.022, 16, 84);
      const r1Mat = new THREE.MeshStandardMaterial({
        color: theme.rimHex,
        metalness: 0.95,
        roughness: 0.15,
        transparent: true,
        opacity: 0.72,
      });
      ring1MatRef.current = r1Mat;
      const r1 = new THREE.Mesh(r1Geo, r1Mat);
      r1.rotation.x = 1.15;
      r1.rotation.y = 0.35;

      const r2Geo = new THREE.TorusGeometry(1.56, 0.014, 14, 90);
      const r2Mat = new THREE.MeshStandardMaterial({
        color: theme.metalHex,
        metalness: 0.9,
        roughness: 0.25,
        transparent: true,
        opacity: 0.42,
      });
      ring2MatRef.current = r2Mat;
      const r2 = new THREE.Mesh(r2Geo, r2Mat);
      r2.rotation.x = -0.9;
      r2.rotation.z = 0.42;

      ringGroup.add(r1, r2);
      scene.add(ringGroup);
    }

    // Floating ambient energy dust particles
    const pCount = 34;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.18 + Math.random() * 0.75;
      pPos[i * 3] = Math.cos(ang) * rad;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 2.1;
      pPos[i * 3 + 2] = Math.sin(ang) * rad * 0.8;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: theme.rimHex,
      size: 0.055,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    particleMatRef.current = pMat;
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    scene.add(pivot);

    // Studio 3-point metallic lighting + animated specular key
    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const keyLight = new THREE.DirectionalLight(0xfff6dc, 3.2);
    keyLight.position.set(3.2, 4.2, 4.6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(theme.rimHex, 14, 14);
    rimLight.position.set(-2.8, 1.5, 2.5);
    lightRef.current = rimLight;
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x94a3b8, 1.4);
    fillLight.position.set(0, -3.5, 2.2);
    scene.add(fillLight);

    const backRim = new THREE.DirectionalLight(0xffffff, 2.1);
    backRim.position.set(0, 2.2, -4.5);
    scene.add(backRim);

    let rafId = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Smooth idle sway + pointer tilt + spin impulse decay
      spinVelRef.current *= 0.94;
      const idleY = Math.sin(t * 0.85) * 0.38 + t * 0.28;
      pivot.rotation.y += (idleY + targetRotRef.current.y - pivot.rotation.y) * 0.08 + spinVelRef.current;
      pivot.rotation.x += (Math.sin(t * 0.55) * 0.08 + targetRotRef.current.x - pivot.rotation.x) * 0.08;
      pivot.position.y = Math.sin(t * 1.4) * 0.09;

      if (rings) {
        ringGroup.rotation.z = t * 0.24;
        ringGroup.rotation.x = Math.sin(t * 0.4) * 0.16;
      }
      particles.rotation.y = -t * 0.18;
      rimLight.position.x = Math.sin(t * 0.9) * 3.1;
      rimLight.position.y = Math.cos(t * 0.65) * 2.2;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      extrudeGeo.dispose();
      emblemMat.dispose();
      coreGlowGeo.dispose();
      coreGlowMat.dispose();
      pGeo.dispose();
      pMat.dispose();
      ringGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const m = (obj as THREE.Mesh).material;
        if (m && !Array.isArray(m)) m.dispose();
      });
      renderer.dispose();
      matRef.current = null;
      ring1MatRef.current = null;
      ring2MatRef.current = null;
      particleMatRef.current = null;
      lightRef.current = null;
    };
  }, [size, rings, enabled]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!interactive) return;
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      targetRotRef.current.y += dx * 0.012;
      targetRotRef.current.x = Math.max(-0.85, Math.min(0.85, targetRotRef.current.x + dy * 0.008));
      dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      targetRotRef.current.y = nx * 0.9;
      targetRotRef.current.x = ny * 0.55;
    }
  };
  const handlePointerUp = () => {
    dragRef.current.active = false;
  };
  const handlePointerLeave = () => {
    dragRef.current.active = false;
    targetRotRef.current.x = 0.08;
  };

  if (fallback) {
    return (
      <div
        className={`relative flex items-center justify-center select-none ${className}`}
        style={{ width: size, height: size }}
      >
        <div
          className="absolute inset-4 rounded-full blur-2xl opacity-35"
          style={{ background: THEMES[themeId]?.primary || '#F59E0B' }}
        />
        <EmblemMark themeId={themeId} size={Math.round(size * 0.72)} glow className="relative z-10" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      className={`relative flex items-center justify-center select-none touch-none ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      style={{ width: size, height: size }}
      aria-label="3D GUJJAR'S PAY Emblem"
    />
  );
}
