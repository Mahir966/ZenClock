'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { playAquariumFeedPlop } from '@/lib/audio';

interface DigitalAquariumProps {
  theme: 'dark' | 'light';
  isAmbientAudioOn: boolean;
  onFoodDropped?: () => void;
  onFoodEaten?: () => void;
}

interface VoxelDef {
  x: number;
  y: number;
  z?: number;
  color: string;
}

interface FishTemplate {
  name: string;
  body: VoxelDef[];
  tail: VoxelDef[];
  fin?: VoxelDef[];
  scale: number;
  baseSpeed: number;
  maxSpeed: number;
  turnRate: number;
  preferredY: number;
  personalSpace: number;
}

interface FishEntity {
  group: THREE.Group;
  tailGroup: THREE.Group;
  finGroup?: THREE.Group;
  template: FishTemplate;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  targetYaw: number;
  pitch: number;
  roll: number;
  speedMultiplier: number;
  targetSpeedMult: number;
  wanderTimer: number;
  wanderTarget: THREE.Vector3;
  idleTimer: number;
  isIdling: boolean;
  tailPhase: number;
  hungerCooldown: number;
  reactionDelay: number;
  focusedPelletId: number | null;
}

interface FoodPellet {
  id: number;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  velY: number;
  swayPhase: number;
  swayAmp: number;
  age: number;
  groundedAge: number;
  consumed: boolean;
}

interface ParticleFx {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isBubble: boolean;
  wobblePhase: number;
}

interface SurfaceRipple {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface KelpStrand {
  segments: THREE.Mesh[];
  baseX: number;
  baseY: number;
  baseZ: number;
  phaseOffset: number;
  freq: number;
  amp: number;
}

// Crisp Pixel-Inspired Voxel Fish Designs matching attached video aesthetic
const FISH_TEMPLATES: FishTemplate[] = [
  {
    name: 'Azure Tang',
    scale: 0.145,
    baseSpeed: 1.05,
    maxSpeed: 2.35,
    turnRate: 2.8,
    preferredY: 0.15,
    personalSpace: 1.05,
    body: [
      { x: 2, y: 0, color: '#38bdf8' },
      { x: 1, y: 1, color: '#2563eb' },
      { x: 1, y: 0, color: '#0f172a' }, // pixel eye
      { x: 1, y: -1, color: '#38bdf8' },
      { x: 0, y: 1.5, color: '#1d4ed8' },
      { x: 0, y: 1, color: '#3b82f6' },
      { x: 0, y: 0, color: '#60a5fa' },
      { x: 0, y: -1, color: '#38bdf8' },
      { x: -1, y: 1, color: '#2563eb' },
      { x: -1, y: 0, color: '#3b82f6' },
      { x: -1, y: -1, color: '#0ea5e9' },
      { x: -2, y: 0, color: '#1d4ed8' },
    ],
    tail: [
      { x: -3, y: 1, color: '#facc15' },
      { x: -3, y: 0, color: '#eab308' },
      { x: -3, y: -1, color: '#facc15' },
      { x: -4, y: 1.2, color: '#fde047' },
      { x: -4, y: -1.2, color: '#fde047' },
    ],
    fin: [{ x: 0, y: -1.6, z: 0.3, color: '#facc15' }],
  },
  {
    name: 'Solar Clownfish',
    scale: 0.12,
    baseSpeed: 1.35,
    maxSpeed: 2.75,
    turnRate: 3.6,
    preferredY: -0.25,
    personalSpace: 0.85,
    body: [
      { x: 2, y: 0, color: '#f97316' },
      { x: 1, y: 1, color: '#fb923c' },
      { x: 1, y: 0, color: '#111827' }, // eye
      { x: 1, y: -1, color: '#ea580c' },
      { x: 0, y: 1, color: '#fff7ed' }, // white stripe
      { x: 0, y: 0, color: '#f8fafc' },
      { x: 0, y: -1, color: '#fff7ed' },
      { x: -1, y: 1, color: '#f97316' },
      { x: -1, y: 0, color: '#fbbf24' },
      { x: -1, y: -1, color: '#ea580c' },
    ],
    tail: [
      { x: -2, y: 0.8, color: '#fb923c' },
      { x: -2, y: 0, color: '#f97316' },
      { x: -2, y: -0.8, color: '#fb923c' },
    ],
  },
  {
    name: 'Mint Chromis',
    scale: 0.108,
    baseSpeed: 1.55,
    maxSpeed: 3.05,
    turnRate: 4.1,
    preferredY: 0.6,
    personalSpace: 0.78,
    body: [
      { x: 2, y: 0, color: '#6ee7b7' },
      { x: 1, y: 1, color: '#34d399' },
      { x: 1, y: 0, color: '#064e3b' },
      { x: 1, y: -1, color: '#6ee7b7' },
      { x: 0, y: 1, color: '#10b981' },
      { x: 0, y: 0, color: '#a7f3d0' },
      { x: 0, y: -1, color: '#34d399' },
      { x: -1, y: 0, color: '#10b981' },
    ],
    tail: [
      { x: -2, y: 0.9, color: '#a3e635' },
      { x: -2, y: -0.9, color: '#a3e635' },
    ],
  },
  {
    name: 'Sunfire Goldfish',
    scale: 0.125,
    baseSpeed: 1.18,
    maxSpeed: 2.55,
    turnRate: 3.2,
    preferredY: -0.45,
    personalSpace: 0.9,
    body: [
      { x: 2, y: 0, color: '#fbbf24' },
      { x: 1, y: 1, color: '#f59e0b' },
      { x: 1, y: 0, color: '#0f172a' },
      { x: 1, y: -1, color: '#fde047' },
      { x: 0, y: 1.2, color: '#f59e0b' },
      { x: 0, y: 0, color: '#fef08a' },
      { x: 0, y: -1, color: '#fbbf24' },
      { x: -1, y: 0, color: '#f59e0b' },
    ],
    tail: [
      { x: -2, y: 0.9, color: '#fde047' },
      { x: -2, y: 0, color: '#fbbf24' },
      { x: -2, y: -0.9, color: '#fde047' },
      { x: -3, y: 1.1, color: '#fef9c3' },
      { x: -3, y: -1.1, color: '#fef9c3' },
    ],
  },
  {
    name: 'Coral Guppy',
    scale: 0.095,
    baseSpeed: 1.65,
    maxSpeed: 3.2,
    turnRate: 4.3,
    preferredY: 0.45,
    personalSpace: 0.72,
    body: [
      { x: 1.5, y: 0, color: '#fda4af' },
      { x: 0.5, y: 0.8, color: '#fb7185' },
      { x: 0.5, y: 0, color: '#111827' },
      { x: 0.5, y: -0.8, color: '#fda4af' },
      { x: -0.5, y: 0, color: '#f43f5e' },
    ],
    tail: [
      { x: -1.5, y: 0.7, color: '#fdba74' },
      { x: -1.5, y: 0, color: '#fb7185' },
      { x: -1.5, y: -0.7, color: '#fdba74' },
    ],
  },
  {
    name: 'Cyan Neon Tetra',
    scale: 0.1,
    baseSpeed: 1.32,
    maxSpeed: 2.8,
    turnRate: 3.5,
    preferredY: -0.05,
    personalSpace: 0.8,
    body: [
      { x: 2, y: 0, color: '#e0f2fe' },
      { x: 1, y: 0.7, color: '#22d3ee' },
      { x: 1, y: 0, color: '#0f172a' },
      { x: 1, y: -0.7, color: '#f1f5f9' },
      { x: 0, y: 0.7, color: '#06b6d4' },
      { x: 0, y: 0, color: '#67e8f9' },
      { x: 0, y: -0.7, color: '#bae6fd' },
      { x: -1, y: 0, color: '#38bdf8' },
    ],
    tail: [
      { x: -2, y: 0.6, color: '#a5f3fc' },
      { x: -2, y: -0.6, color: '#a5f3fc' },
    ],
  },
];

export default function DigitalAquarium({
  theme,
  isAmbientAudioOn,
  onFoodDropped,
  onFoodEaten,
}: DigitalAquariumProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const ambientAudioRef = useRef(isAmbientAudioOn);
  const dropCbRef = useRef(onFoodDropped);
  const eatCbRef = useRef(onFoodEaten);

  const [webglFailed, setWebglFailed] = useState(false);
  const [recentFeedPulse, setRecentFeedPulse] = useState(false);

  // Refs for dropping food from pointer handler inside React
  const feedTriggerRef = useRef<((normX: number, normY: number) => void) | null>(null);

  useEffect(() => {
    ambientAudioRef.current = isAmbientAudioOn;
  }, [isAmbientAudioOn]);

  useEffect(() => {
    dropCbRef.current = onFoodDropped;
    eatCbRef.current = onFoodEaten;
  }, [onFoodDropped, onFoodEaten]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 140);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020813');
    scene.fog = new THREE.FogExp2('#020813', 0.045);

    const aspect = width / height;
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 60);
    camera.position.set(0, 0.15, 7.6);
    camera.lookAt(0, 0, 0);

    // Tank world dimensions computed from visible frustum at z = 0
    const computeTankBounds = (cam: THREE.PerspectiveCamera) => {
      const vFov = (cam.fov * Math.PI) / 180;
      const visH = 2 * Math.tan(vFov / 2) * cam.position.z;
      const visW = visH * cam.aspect;
      return {
        halfW: visW * 0.48,
        seabedY: -visH * 0.37,
        waterlineY: visH * 0.38,
        minZ: -1.1,
        maxZ: 1.0,
        visW,
        visH,
      };
    };

    let bounds = computeTankBounds(camera);

    // Track disposable resources
    const disposables: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Lighting — Abyssal Depth + Cyan Top Shimmer
    const ambientLight = new THREE.AmbientLight('#0e7490', 1.1);
    scene.add(ambientLight);

    const topCyanLight = new THREE.PointLight('#22d3ee', 2.4, 22);
    topCyanLight.position.set(0, 4.2, 3.0);
    scene.add(topCyanLight);

    const bottomGlowLight = new THREE.PointLight('#06b6d4', 1.4, 14);
    bottomGlowLight.position.set(0, -3.5, 2.2);
    scene.add(bottomGlowLight);

    const fillLight = new THREE.DirectionalLight('#e0f2fe', 0.9);
    fillLight.position.set(2, 3, 5);
    scene.add(fillLight);

    // 1. Cyan Waterline Surface (Segmented pixel wave bar across top)
    const waterlineSegments: THREE.Mesh[] = [];
    const waveSegCount = 34;
    const waveVoxelGeo = track(new THREE.BoxGeometry(0.32, 0.085, 0.32));
    const waveMatTop = track(
      new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.9 })
    );
    const waveMatGlow = track(
      new THREE.MeshBasicMaterial({ color: '#67e8f9', transparent: true, opacity: 0.45 })
    );
    const waterlineGroup = new THREE.Group();
    scene.add(waterlineGroup);

    for (let i = 0; i < waveSegCount; i++) {
      const ratio = i / (waveSegCount - 1) - 0.5;
      const m = new THREE.Mesh(waveVoxelGeo, i % 2 === 0 ? waveMatTop : waveMatGlow);
      m.position.set(ratio * (bounds.visW * 1.04), bounds.waterlineY + 0.16, 0.15);
      waterlineGroup.add(m);
      waterlineSegments.push(m);
    }

    // 2. Cyan Seabed Substrate (Layered voxel floor like attached video)
    const sandGroup = new THREE.Group();
    scene.add(sandGroup);
    const sandMainGeo = track(new THREE.BoxGeometry(bounds.visW * 1.15, 0.46, 2.6));
    const sandMainMat = track(
      new THREE.MeshStandardMaterial({
        color: '#0891b2',
        emissive: '#0e7490',
        emissiveIntensity: 0.55,
        roughness: 0.85,
      })
    );
    const sandBaseMesh = new THREE.Mesh(sandMainGeo, sandMainMat);
    sandBaseMesh.position.set(0, bounds.seabedY - 0.35, -0.15);
    sandGroup.add(sandBaseMesh);

    // Top bright cyan pixel stipple blocks along substrate surface
    const sandBlockGeo = track(new THREE.BoxGeometry(0.18, 0.09, 0.24));
    const sandBrightMat = track(
      new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.92 })
    );
    const sandMidMat = track(
      new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.78 })
    );
    for (let i = 0; i < 42; i++) {
      const bx = ((i / 41) - 0.5) * bounds.visW * 1.04;
      const bz = ((i * 37) % 10) * 0.14 - 0.65;
      const b = new THREE.Mesh(sandBlockGeo, i % 3 === 0 ? sandBrightMat : sandMidMat);
      b.position.set(bx, bounds.seabedY - 0.12 + ((i % 2) * 0.03), bz);
      sandGroup.add(b);
    }

    // 3. Glowing Pixel Seaweed / Aquatic Kelp Columns
    const kelpStrands: KelpStrand[] = [];
    const kelpVoxelGeo = track(new THREE.BoxGeometry(0.12, 0.14, 0.11));
    const kelpDarkMat = track(
      new THREE.MeshStandardMaterial({
        color: '#16a34a',
        emissive: '#15803d',
        emissiveIntensity: 0.45,
        roughness: 0.5,
      })
    );
    const kelpBrightMat = track(
      new THREE.MeshStandardMaterial({
        color: '#4ade80',
        emissive: '#22c55e',
        emissiveIntensity: 0.65,
        roughness: 0.4,
      })
    );
    const kelpDefs = [
      { xRatio: -0.41, z: -0.35, hCount: 14 },
      { xRatio: -0.36, z: -0.15, hCount: 9 },
      { xRatio: -0.22, z: -0.6, hCount: 11 },
      { xRatio: 0.14, z: -0.55, hCount: 8 },
      { xRatio: 0.30, z: -0.25, hCount: 15 },
      { xRatio: 0.36, z: -0.45, hCount: 10 },
      { xRatio: 0.43, z: -0.15, hCount: 12 },
    ];

    kelpDefs.forEach((def, idx) => {
      const segments: THREE.Mesh[] = [];
      const baseX = def.xRatio * bounds.visW;
      const baseY = bounds.seabedY - 0.05;
      for (let s = 0; s < def.hCount; s++) {
        const seg = new THREE.Mesh(kelpVoxelGeo, s % 3 === 2 ? kelpBrightMat : kelpDarkMat);
        seg.position.set(baseX, baseY + s * 0.145, def.z);
        scene.add(seg);
        segments.push(seg);
      }
      kelpStrands.push({
        segments,
        baseX,
        baseY,
        baseZ: def.z,
        phaseOffset: idx * 1.37,
        freq: 1.05 + (idx % 3) * 0.28,
        amp: 0.045 + (idx % 2) * 0.025,
      });
    });

    // 4. Suspended Underwater Plankton / Matrix Dust Particles
    const planktonCount = 95;
    const planktonPositions = new Float32Array(planktonCount * 3);
    for (let i = 0; i < planktonCount; i++) {
      planktonPositions[i * 3] = (Math.random() - 0.5) * bounds.visW * 1.1;
      planktonPositions[i * 3 + 1] =
        bounds.seabedY + Math.random() * (bounds.waterlineY - bounds.seabedY);
      planktonPositions[i * 3 + 2] = -0.9 + Math.random() * 1.9;
    }
    const planktonGeo = track(new THREE.BufferGeometry());
    planktonGeo.setAttribute('position', new THREE.BufferAttribute(planktonPositions, 3));
    const planktonMat = track(
      new THREE.PointsMaterial({
        color: '#67e8f9',
        size: 0.045,
        transparent: true,
        opacity: 0.35,
      })
    );
    const planktonPoints = new THREE.Points(planktonGeo, planktonMat);
    scene.add(planktonPoints);

    // 5. Pixel Fish Builder
    const voxelCacheGeo = track(new THREE.BoxGeometry(1, 1, 0.92));
    const matCache = new Map<string, THREE.MeshStandardMaterial>();
    const getVoxelMat = (hex: string) => {
      let m = matCache.get(hex);
      if (!m) {
        m = track(
          new THREE.MeshStandardMaterial({
            color: hex,
            emissive: hex,
            emissiveIntensity: 0.25,
            roughness: 0.35,
            metalness: 0.15,
          })
        );
        matCache.set(hex, m);
      }
      return m;
    };

    const spawnFish = (template: FishTemplate, index: number): FishEntity => {
      const group = new THREE.Group();
      const bodyGroup = new THREE.Group();
      const tailGroup = new THREE.Group();

      for (const v of template.body) {
        const mesh = new THREE.Mesh(voxelCacheGeo, getVoxelMat(v.color));
        mesh.scale.setScalar(template.scale);
        mesh.position.set(v.x * template.scale, v.y * template.scale, (v.z || 0) * template.scale);
        bodyGroup.add(mesh);
      }

      // Pivot tail cleanly at x = -1.6 * scale
      const tailPivotX = -1.5 * template.scale;
      tailGroup.position.set(tailPivotX, 0, 0);
      for (const v of template.tail) {
        const mesh = new THREE.Mesh(voxelCacheGeo, getVoxelMat(v.color));
        mesh.scale.setScalar(template.scale);
        mesh.position.set(
          v.x * template.scale - tailPivotX,
          v.y * template.scale,
          (v.z || 0) * template.scale
        );
        tailGroup.add(mesh);
      }

      let finGroup: THREE.Group | undefined;
      if (template.fin) {
        finGroup = new THREE.Group();
        for (const v of template.fin) {
          const mesh = new THREE.Mesh(voxelCacheGeo, getVoxelMat(v.color));
          mesh.scale.setScalar(template.scale * 0.85);
          mesh.position.set(v.x * template.scale, v.y * template.scale, (v.z || 0) * template.scale);
          finGroup.add(mesh);
        }
        group.add(finGroup);
      }

      group.add(bodyGroup);
      group.add(tailGroup);
      scene.add(group);

      const startFacingRight = index % 2 === 0;
      const startX = (Math.random() - 0.5) * bounds.halfW * 1.5;
      const midY = (bounds.seabedY + bounds.waterlineY) * 0.5;
      const spanY = bounds.waterlineY - bounds.seabedY;
      const startY = midY + template.preferredY * (spanY * 0.35) + (Math.random() - 0.5) * 0.45;
      const startZ = -0.45 + Math.random() * 0.9;

      group.position.set(startX, startY, startZ);

      const initialYaw = startFacingRight ? 0 : Math.PI;
      const speed = template.baseSpeed * (0.8 + Math.random() * 0.4);
      const vel = new THREE.Vector3(Math.cos(initialYaw) * speed, (Math.random() - 0.5) * 0.25, 0);

      return {
        group,
        tailGroup,
        finGroup,
        template,
        pos: group.position,
        vel,
        yaw: initialYaw,
        targetYaw: initialYaw,
        pitch: 0,
        roll: 0,
        speedMultiplier: 1,
        targetSpeedMult: 0.9 + Math.random() * 0.3,
        wanderTimer: 0.5 + Math.random() * 2.5,
        wanderTarget: new THREE.Vector3(
          (Math.random() - 0.5) * bounds.halfW * 1.5,
          bounds.seabedY + 0.45 + Math.random() * (spanY - 0.8),
          (Math.random() - 0.5) * 0.9
        ),
        idleTimer: Math.random() * 4,
        isIdling: false,
        tailPhase: Math.random() * Math.PI * 2,
        hungerCooldown: 0,
        reactionDelay: 0.04 + Math.random() * 0.22,
        focusedPelletId: null,
      };
    };

    const fishes: FishEntity[] = FISH_TEMPLATES.map((tpl, i) => spawnFish(tpl, i));

    // Shared effect pools
    const foodGeo = track(new THREE.BoxGeometry(0.08, 0.08, 0.08));
    const foodMat = track(
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    const foodMatAlt = track(
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );

    const bubbleGeo = track(new THREE.BoxGeometry(0.055, 0.055, 0.055));
    const bubbleMat = track(
      new THREE.MeshBasicMaterial({ color: '#a5f3fc', transparent: true, opacity: 0.72 })
    );

    const sparkleGeo = track(new THREE.BoxGeometry(0.05, 0.05, 0.05));
    const sparkleMat = track(
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.95 })
    );

    const rippleGeo = track(new THREE.RingGeometry(0.06, 0.11, 20));
    const rippleMatProto = track(
      new THREE.MeshBasicMaterial({
        color: '#67e8f9',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      })
    );

    const pellets: FoodPellet[] = [];
    const particles: ParticleFx[] = [];
    const ripples: SurfaceRipple[] = [];
    let nextPelletId = 1;
    let bubbleEmitAccumulator = 0;

    const spawnBubble = (x: number, y: number, z: number, vySpeed = 0.55) => {
      if (particles.length > 140) return;
      const m = new THREE.Mesh(bubbleGeo, bubbleMat.clone());
      m.position.set(x, y, z);
      scene.add(m);
      particles.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.08, vySpeed + Math.random() * 0.25, 0),
        life: 0,
        maxLife: 2.2 + Math.random() * 1.6,
        isBubble: true,
        wobblePhase: Math.random() * Math.PI * 2,
      });
    };

    const spawnEatSparkles = (origin: THREE.Vector3) => {
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(sparkleGeo, sparkleMat.clone());
        m.position.copy(origin);
        scene.add(m);
        particles.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 1.6,
            (Math.random() - 0.2) * 1.4,
            (Math.random() - 0.5) * 0.8
          ),
          life: 0,
          maxLife: 0.42 + Math.random() * 0.22,
          isBubble: false,
          wobblePhase: 0,
        });
      }
      spawnBubble(origin.x, origin.y + 0.05, origin.z, 0.75);
    };

    const spawnWaterlineRipple = (worldX: number, worldZ: number) => {
      const m = new THREE.Mesh(rippleGeo, rippleMatProto.clone());
      m.position.set(worldX, bounds.waterlineY + 0.14, worldZ);
      m.rotation.x = Math.PI / 2;
      scene.add(m);
      ripples.push({ mesh: m, life: 0, maxLife: 0.85 });
    };

    const dropFoodAt = (normX: number, normY: number) => {
      const clampedX = Math.max(-0.92, Math.min(0.92, normX * 2 - 1));
      const worldX = clampedX * bounds.halfW;
      const clickWorldY = bounds.waterlineY - normY * (bounds.waterlineY - bounds.seabedY);
      const dropZ = (Math.random() - 0.5) * 0.55;

      // Waterline ripple + entry splash
      spawnWaterlineRipple(worldX, dropZ);
      for (let i = 0; i < 3; i++) {
        spawnBubble(worldX + (Math.random() - 0.5) * 0.25, bounds.waterlineY - 0.05, dropZ, -0.35);
      }

      // Drop 4 golden pixel food flakes from above waterline
      const count = 4;
      for (let i = 0; i < count; i++) {
        if (pellets.length >= 28) {
          const oldest = pellets.shift();
          if (oldest) scene.remove(oldest.mesh);
        }
        const mesh = new THREE.Mesh(foodGeo, i % 2 === 0 ? foodMat : foodMatAlt);
        const startX = worldX + (Math.random() - 0.5) * 0.42;
        const startY = bounds.waterlineY + 0.05 + i * 0.09;
        mesh.position.set(startX, startY, dropZ + (Math.random() - 0.5) * 0.25);
        scene.add(mesh);
        pellets.push({
          id: nextPelletId++,
          mesh,
          pos: mesh.position,
          velY: -(0.36 + Math.random() * 0.16),
          swayPhase: Math.random() * Math.PI * 2,
          swayAmp: 0.25 + Math.random() * 0.22,
          age: 0,
          groundedAge: 0,
          consumed: false,
        });
      }

      // Also drop an underwater tap pulse ring if clicked deeper in tank
      if (normY > 0.25) {
        const tapRipple = new THREE.Mesh(rippleGeo, rippleMatProto.clone());
        tapRipple.position.set(worldX, clickWorldY, dropZ + 0.2);
        scene.add(tapRipple);
        ripples.push({ mesh: tapRipple, life: 0, maxLife: 0.55 });
      }

      if (ambientAudioRef.current) {
        playAquariumFeedPlop();
      }
      setRecentFeedPulse(true);
      setTimeout(() => setRecentFeedPulse(false), 380);
      dropCbRef.current?.();
    };

    feedTriggerRef.current = dropFoodAt;

    // Helper for smooth shortest angle interpolation
    const lerpAngle = (a: number, b: number, t: number) => {
      let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return a + diff * t;
    };

    const clock = new THREE.Clock();
    let animId = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = clock.elapsedTime;
      const motionScale = prefersReducedMotion ? 0.28 : 1.0;

      // A. Animate cyan surface waterline wave
      for (let i = 0; i < waterlineSegments.length; i++) {
        const seg = waterlineSegments[i];
        seg.position.y =
          bounds.waterlineY +
          0.16 +
          Math.sin(elapsed * 2.1 + i * 0.45) * 0.025 * motionScale;
      }

      // B. Sway glowing pixel kelp stalks organically
      for (const strand of kelpStrands) {
        for (let s = 0; s < strand.segments.length; s++) {
          const seg = strand.segments[s];
          const heightFactor = (s + 1) / strand.segments.length;
          const sway =
            Math.sin(elapsed * strand.freq + strand.phaseOffset - s * 0.38) *
            strand.amp *
            heightFactor *
            motionScale;
          const microSway =
            Math.cos(elapsed * (strand.freq * 1.7) + s * 0.22) *
            0.012 *
            heightFactor *
            motionScale;
          seg.position.x = strand.baseX + sway + microSway;
        }
      }

      // C. Ambient bubble emitter streams (left side main column + gentle right vent)
      bubbleEmitAccumulator += dt * motionScale;
      if (bubbleEmitAccumulator > 0.28) {
        bubbleEmitAccumulator = 0;
        const leftVentX = -bounds.halfW * 0.84 + (Math.random() - 0.5) * 0.22;
        spawnBubble(leftVentX, bounds.seabedY + 0.05, -0.2 + Math.random() * 0.2, 0.58);
        if (Math.random() < 0.35) {
          const rightVentX = bounds.halfW * 0.72 + (Math.random() - 0.5) * 0.2;
          spawnBubble(rightVentX, bounds.seabedY + 0.05, -0.35, 0.48);
        }
      }

      // D. Drift suspended underwater plankton gently
      const pAttr = planktonGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < planktonCount; i++) {
        let px = pAttr.getX(i) + Math.sin(elapsed * 0.4 + i) * 0.0018 * motionScale;
        let py = pAttr.getY(i) + Math.cos(elapsed * 0.35 + i * 1.7) * 0.0012 * motionScale;
        if (px > bounds.halfW * 1.05) px = -bounds.halfW * 1.05;
        if (px < -bounds.halfW * 1.05) px = bounds.halfW * 1.05;
        if (py > bounds.waterlineY) py = bounds.seabedY + 0.2;
        pAttr.setXY(i, px, py);
      }
      pAttr.needsUpdate = true;

      // E. Update falling food pellets
      for (let i = pellets.length - 1; i >= 0; i--) {
        const p = pellets[i];
        p.age += dt;
        if (p.consumed) {
          scene.remove(p.mesh);
          pellets.splice(i, 1);
          continue;
        }
        if (p.pos.y > bounds.seabedY + 0.04) {
          p.pos.y += p.velY * dt * (prefersReducedMotion ? 0.5 : 1);
          p.pos.x += Math.sin(elapsed * 2.4 + p.swayPhase) * p.swayAmp * dt;
          p.mesh.rotation.z += 1.6 * dt;
          p.mesh.rotation.x += 1.1 * dt;
        } else {
          p.pos.y = bounds.seabedY + 0.04;
          p.groundedAge += dt;
          if (p.groundedAge > 5.0) {
            scene.remove(p.mesh);
            pellets.splice(i, 1);
          }
        }
      }

      // F. Update bubbles & eat sparkles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.isBubble) {
          pt.mesh.position.y += pt.vel.y * dt;
          pt.mesh.position.x +=
            (pt.vel.x + Math.sin(elapsed * 3.5 + pt.wobblePhase) * 0.14) * dt;
          const fade = Math.max(0, 1 - pt.life / pt.maxLife);
          (pt.mesh.material as THREE.MeshBasicMaterial).opacity = 0.72 * fade;
          if (pt.mesh.position.y >= bounds.waterlineY + 0.1 || pt.life >= pt.maxLife) {
            scene.remove(pt.mesh);
            (pt.mesh.material as THREE.Material).dispose();
            particles.splice(i, 1);
          }
        } else {
          pt.mesh.position.addScaledVector(pt.vel, dt);
          pt.vel.multiplyScalar(0.94);
          const fade = Math.max(0, 1 - pt.life / pt.maxLife);
          (pt.mesh.material as THREE.MeshBasicMaterial).opacity = fade;
          if (pt.life >= pt.maxLife) {
            scene.remove(pt.mesh);
            (pt.mesh.material as THREE.Material).dispose();
            particles.splice(i, 1);
          }
        }
      }

      // G. Update expanding ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.life += dt;
        const progress = r.life / r.maxLife;
        const sc = 1 + progress * 4.2;
        r.mesh.scale.setScalar(sc);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - progress));
        if (r.life >= r.maxLife) {
          scene.remove(r.mesh);
          (r.mesh.material as THREE.Material).dispose();
          ripples.splice(i, 1);
        }
      }

      // H. Autonomous Natural Steering & Feeding AI per Fish
      const spanY = bounds.waterlineY - bounds.seabedY;
      for (let idx = 0; idx < fishes.length; idx++) {
        const fish = fishes[idx];
        fish.hungerCooldown = Math.max(0, fish.hungerCooldown - dt);

        // 1) Look for available food pellets organically
        let nearestPellet: FoodPellet | null = null;
        let nearestDistSq = Infinity;
        if (pellets.length > 0 && fish.hungerCooldown <= 0) {
          for (const pel of pellets) {
            if (pel.consumed || pel.age < fish.reactionDelay) continue;
            const dSq = fish.pos.distanceToSquared(pel.pos);
            if (dSq < nearestDistSq) {
              nearestDistSq = dSq;
              nearestPellet = pel;
            }
          }
        }

        const desiredDir = new THREE.Vector3();
        let targetSpeed = fish.template.baseSpeed * fish.speedMultiplier;

        if (nearestPellet) {
          fish.isIdling = false;
          // Seek food pellet smoothly with agile burst
          desiredDir.subVectors(nearestPellet.pos, fish.pos).normalize();
          const dist = Math.sqrt(nearestDistSq);
          targetSpeed = fish.template.maxSpeed * (dist < 0.55 ? 0.72 : 1.0);

          // Check eat contact threshold
          if (dist < 0.24) {
            nearestPellet.consumed = true;
            spawnEatSparkles(nearestPellet.pos);
            fish.hungerCooldown = 0.35 + Math.random() * 0.35;
            eatCbRef.current?.();
          }
        } else {
          // 2) Natural unpredictable wandering with varied cruise/pause rhythms
          fish.idleTimer -= dt;
          if (fish.idleTimer <= 0) {
            fish.isIdling = !fish.isIdling && Math.random() < 0.28;
            fish.idleTimer = fish.isIdling
              ? 0.7 + Math.random() * 1.1
              : 2.2 + Math.random() * 3.8;
            if (!fish.isIdling) {
              fish.targetSpeedMult = 0.72 + Math.random() * 0.62;
            }
          }

          fish.wanderTimer -= dt;
          const distToTarget = fish.pos.distanceTo(fish.wanderTarget);
          if (fish.wanderTimer <= 0 || distToTarget < 0.45) {
            fish.wanderTimer = 1.6 + Math.random() * 3.0;
            // Pick biased yet unpredictable waypoint within safe swim zone
            const padX = bounds.halfW * 0.84;
            const minY = bounds.seabedY + 0.32;
            const maxY = bounds.waterlineY - 0.25;
            const prefY = (minY + maxY) * 0.5 + fish.template.preferredY * (spanY * 0.28);
            const randomY = minY + Math.random() * (maxY - minY);
            const chosenY = Math.max(minY, Math.min(maxY, prefY * 0.45 + randomY * 0.55));
            fish.wanderTarget.set(
              (Math.random() * 2 - 1) * padX,
              chosenY,
              bounds.minZ * 0.75 + Math.random() * (bounds.maxZ - bounds.minZ) * 0.75
            );
          }

          desiredDir.subVectors(fish.wanderTarget, fish.pos);
          if (desiredDir.lengthSq() > 0.0001) desiredDir.normalize();
          fish.speedMultiplier += (fish.targetSpeedMult - fish.speedMultiplier) * Math.min(1, dt * 1.6);
          targetSpeed = fish.isIdling
            ? fish.template.baseSpeed * 0.24
            : fish.template.baseSpeed * fish.speedMultiplier;
        }

        // 3) Soft separation force between fish (avoid awkward collisions)
        for (let otherIdx = 0; otherIdx < fishes.length; otherIdx++) {
          if (idx === otherIdx) continue;
          const other = fishes[otherIdx];
          const diff = new THREE.Vector3().subVectors(fish.pos, other.pos);
          const dist = diff.length();
          const minSep = (fish.template.personalSpace + other.template.personalSpace) * 0.42;
          if (dist > 0.001 && dist < minSep) {
            const strength = ((minSep - dist) / minSep) * 1.5;
            desiredDir.addScaledVector(diff.normalize(), strength);
          }
        }

        // 4) Smooth boundary containment repulsion
        const wallMarginX = bounds.halfW * 0.82;
        if (fish.pos.x > wallMarginX) desiredDir.x -= (fish.pos.x - wallMarginX) * 2.5;
        if (fish.pos.x < -wallMarginX) desiredDir.x += (-wallMarginX - fish.pos.x) * 2.5;
        if (fish.pos.y > bounds.waterlineY - 0.18) {
          desiredDir.y -= (fish.pos.y - (bounds.waterlineY - 0.18)) * 3.2;
        }
        if (fish.pos.y < bounds.seabedY + 0.24) {
          desiredDir.y += (bounds.seabedY + 0.24 - fish.pos.y) * 3.2;
        }
        if (fish.pos.z > bounds.maxZ * 0.85) desiredDir.z -= (fish.pos.z - bounds.maxZ * 0.85) * 2.2;
        if (fish.pos.z < bounds.minZ * 0.85) desiredDir.z += (bounds.minZ * 0.85 - fish.pos.z) * 2.2;

        if (desiredDir.lengthSq() > 0.0001) desiredDir.normalize();

        // 5) Smooth velocity steering
        const desiredVel = desiredDir.multiplyScalar(targetSpeed * motionScale);
        const steerAlpha = Math.min(1, dt * fish.template.turnRate);
        fish.vel.lerp(desiredVel, steerAlpha);

        // Apply gentle buoyant vertical micro-bobbing even while cruising
        fish.pos.addScaledVector(fish.vel, dt);
        fish.pos.y += Math.sin(elapsed * 2.0 + idx * 1.4) * 0.015 * dt;

        // Hard clamp inside glass walls as fail-safe
        fish.pos.x = Math.max(-bounds.halfW * 0.94, Math.min(bounds.halfW * 0.94, fish.pos.x));
        fish.pos.y = Math.max(bounds.seabedY + 0.18, Math.min(bounds.waterlineY - 0.06, fish.pos.y));
        fish.pos.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, fish.pos.z));

        // 6) Smooth 3D Orientation (Facing velocity without jarring teleport flips)
        const speedMag = fish.vel.length();
        const planarSpeed = Math.hypot(fish.vel.x, fish.vel.z);
        if (planarSpeed > 0.06) {
          // Bias fish slightly toward front camera (+z) when turning so turn is smooth 3D curve
          fish.targetYaw = Math.atan2(-fish.vel.z, fish.vel.x);
          fish.yaw = lerpAngle(fish.yaw, fish.targetYaw, Math.min(1, dt * (fish.template.turnRate * 1.8)));
        }
        const targetPitch = Math.max(-0.55, Math.min(0.55, Math.atan2(fish.vel.y, Math.max(0.25, planarSpeed))));
        fish.pitch += (targetPitch - fish.pitch) * Math.min(1, dt * 5);

        // Subtle bank into turns
        const yawDiff = ((fish.targetYaw - fish.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        const targetRoll = Math.max(-0.3, Math.min(0.3, yawDiff * 0.35));
        fish.roll += (targetRoll - fish.roll) * Math.min(1, dt * 4);

        // Orient mesh (+X in local mesh coordinates faces swimming velocity direction)
        fish.group.rotation.order = 'YXZ';
        fish.group.rotation.y = fish.yaw;
        fish.group.rotation.z = fish.pitch;
        fish.group.rotation.x = fish.roll;

        // Tail wag frequency dynamically scales with swim velocity + subtle idle flutter
        const wagFreq = 4.2 + speedMag * 5.8;
        fish.tailPhase += dt * wagFreq * motionScale;
        fish.tailGroup.rotation.y = Math.sin(fish.tailPhase) * (0.28 + Math.min(0.25, speedMag * 0.12));

        if (fish.finGroup) {
          fish.finGroup.rotation.x = Math.sin(fish.tailPhase * 0.85) * 0.25;
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    // Responsive ResizeObserver
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 160);
      const h = Math.max(container.clientHeight, 110);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      bounds = computeTankBounds(camera);
    };

    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObs?.observe(container);
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      resizeObs?.disconnect();
      window.removeEventListener('resize', handleResize);
      feedTriggerRef.current = null;
      for (const p of particles) {
        (p.mesh.material as THREE.Material).dispose();
      }
      for (const r of ripples) {
        (r.mesh.material as THREE.Material).dispose();
      }
      for (const d of disposables) {
        d.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const handlePointerFeed = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    feedTriggerRef.current?.(normX, normY);
  };

  if (webglFailed) {
    return <Fallback2DAquarium theme={theme} onFoodDropped={onFoodDropped} />;
  }

  return (
    <div
      onPointerDown={handlePointerFeed}
      role="button"
      tabIndex={0}
      aria-label="Interactive Digital Aquarium — Tap anywhere inside to drop fish food"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          feedTriggerRef.current?.(0.35 + Math.random() * 0.3, 0.25);
        }
      }}
      className={`relative w-full h-full min-h-[155px] rounded-2xl overflow-hidden cursor-crosshair select-none touch-manipulation transition-all ${
        theme === 'light'
          ? 'border border-cyan-500/35 shadow-[inset_0_0_24px_rgba(6,182,212,0.18)]'
          : 'border border-cyan-400/20 shadow-[inset_0_0_24px_rgba(34,211,238,0.12)]'
      }`}
      style={{ backgroundColor: '#020813' }}
    >
      {/* WebGL Three.js Canvas Mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Subtle Pixel LED Grid Overlay matching Reference Video */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(34, 211, 238, 0.28) 1px, transparent 1px)',
          backgroundSize: '8px 8px',
        }}
      />

      {/* Subtle Water Surface Glass Reflection */}
      <div
        className="pointer-events-none absolute top-0 inset-x-0 h-4"
        style={{
          background:
            'linear-gradient(180deg, rgba(34, 211, 238, 0.22) 0%, transparent 100%)',
        }}
      />

      {/* Bottom Interactive Hint Pill */}
      <div className="pointer-events-none absolute bottom-2 right-2.5 flex items-center space-x-1 px-2 py-0.5 rounded-full bg-black/55 border border-cyan-400/25 backdrop-blur-md text-[10px] font-mono text-cyan-200/90">
        <span
          className={`w-1.5 h-1.5 rounded-full transition-transform duration-300 ${
            recentFeedPulse ? 'bg-amber-300 scale-150' : 'bg-cyan-400'
          }`}
        />
        <span>{recentFeedPulse ? 'Pellets dropped!' : 'Tap to feed'}</span>
      </div>
    </div>
  );
}

/**
 * Pure 2D Canvas Failsafe Fallback if WebGL Context is Unavailable
 */
function Fallback2DAquarium({
  theme,
  onFoodDropped,
}: {
  theme: 'dark' | 'light';
  onFoodDropped?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pelletsRef = useRef<{ x: number; y: number; vy: number }[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fishes = [
      { x: 0.3, y: 0.45, vx: 0.08, vy: 0.01, color: '#38bdf8', accent: '#facc15', size: 12 },
      { x: 0.65, y: 0.35, vx: -0.1, vy: 0.02, color: '#f97316', accent: '#fff7ed', size: 9 },
      { x: 0.5, y: 0.65, vx: 0.11, vy: -0.015, color: '#34d399', accent: '#a3e635', size: 8 },
    ];

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = canvas.width;
      const h = canvas.height;

      ctx.fillStyle = '#020813';
      ctx.fillRect(0, 0, w, h);

      // Cyan waterline & substrate
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(0, 6, w, 3);
      ctx.fillStyle = '#0891b2';
      ctx.fillRect(0, h - 14, w, 14);

      // Seaweed stalks
      ctx.fillStyle = '#22c55e';
      [0.12, 0.85].forEach((rx, idx) => {
        for (let s = 0; s < 8; s++) {
          const sx = rx * w + Math.sin(now * 0.002 + idx + s * 0.5) * 3;
          ctx.fillRect(sx, h - 18 - s * 10, 5, 8);
        }
      });

      // Pellets
      pelletsRef.current = pelletsRef.current.filter((p) => {
        p.y += p.vy * dt;
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(p.x * w - 2, p.y * h - 2, 4, 4);
        return p.y < 0.9;
      });

      // Fish
      for (const f of fishes) {
        if (pelletsRef.current.length > 0) {
          const target = pelletsRef.current[0];
          const dx = target.x - f.x;
          const dy = target.y - f.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.04) {
            pelletsRef.current.shift();
          } else {
            f.vx += (dx / dist) * 0.35 * dt;
            f.vy += (dy / dist) * 0.35 * dt;
          }
        }
        const spd = Math.hypot(f.vx, f.vy);
        if (spd > 0.22) {
          f.vx = (f.vx / spd) * 0.22;
          f.vy = (f.vy / spd) * 0.22;
        }
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x < 0.06 || f.x > 0.94) f.vx *= -1;
        if (f.y < 0.14 || f.y > 0.82) f.vy *= -1;

        ctx.fillStyle = f.color;
        ctx.fillRect(f.x * w - f.size * 0.5, f.y * h - f.size * 0.3, f.size, f.size * 0.6);
        ctx.fillStyle = f.accent;
        const tailX = f.vx >= 0 ? f.x * w - f.size * 0.75 : f.x * w + f.size * 0.45;
        ctx.fillRect(tailX, f.y * h - f.size * 0.25, f.size * 0.3, f.size * 0.5);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      onPointerDown={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pelletsRef.current.push({
          x: (e.clientX - rect.left) / rect.width,
          y: 0.08,
          vy: 0.18,
        });
        onFoodDropped?.();
      }}
      className={`relative w-full h-full min-h-[155px] rounded-2xl overflow-hidden cursor-crosshair ${
        theme === 'light' ? 'border border-cyan-500/35' : 'border border-cyan-400/20'
      }`}
    >
      <canvas ref={canvasRef} width={320} height={180} className="w-full h-full block" />
    </div>
  );
}
