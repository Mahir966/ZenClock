'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { AquariumLedConfig } from '@/lib/types';
import { playAquariumFeedPlop } from '@/lib/audio';

interface DigitalAquariumProps {
  theme: 'dark' | 'light';
  isAmbientAudioOn: boolean;
  aquariumConfig: AquariumLedConfig;
  onFoodDropped?: () => void;
  onFoodEaten?: () => void;
}

type ColorRole = 'primary' | 'secondary' | 'eye' | 'fin' | 'belly';

interface AsciiSprite {
  chars: string[];
  roles: string[]; // '1'=primary, '2'=secondary/belly, '3'=eye, '4'=fin, ' '=transparent
}

interface FishSpec {
  id: string;
  species: 'shark' | 'angel' | 'clown' | 'tang' | 'minnow';
  rightSprite: AsciiSprite;
  leftSprite: AsciiSprite;
  width: number;
  height: number;
  homeXNorm: number;
  homeYNorm: number;
  zoneRadiusXNorm: number;
  zoneRadiusYNorm: number;
  driftSpeed: number; // cells per second (calm)
  feedSpeed: number;  // cells per second when moving toward food
  zOrder: number;
}

interface FishState {
  spec: FishSpec;
  x: number;        // float col (drawn rounded to integer grid)
  y: number;        // float row (drawn rounded to integer grid)
  targetX: number;
  targetY: number;
  facingRight: boolean;
  isPaused: boolean;
  phaseTimer: number;
  stepSpeed: number;
  bobPhase: number;
  reactionDelay: number;
  feedCooldown: number;
}

interface Bubble {
  col: number;
  row: number;      // float row rising calmly
  speed: number;    // rows/sec
  wobblePhase: number;
}

interface FoodPellet {
  id: number;
  col: number;
  row: number;
  vx: number;
  sinkSpeed: number;
  age: number;
  eaten: boolean;
}

interface WaterRipple {
  col: number;
  age: number;
  maxAge: number;
}

interface PlantCluster {
  baseCol: number;
  height: number;
  phase: number;
  colorIdx: 0 | 1;
}

interface GridCell {
  char: string;
  color: string;
  alpha: number;
  glow: number;
}

const CHAR_FLIP_MAP: Record<string, string> = {
  '/': '\\',
  '\\': '/',
  '<': '>',
  '>': '<',
  '(': ')',
  ')': '(',
  '[': ']',
  ']': '[',
  '{': '}',
  '}': '{',
};

function flipAsciiLine(line: string): string {
  return line
    .split('')
    .reverse()
    .map((ch) => CHAR_FLIP_MAP[ch] ?? ch)
    .join('');
}

function flipSprite(sprite: AsciiSprite): AsciiSprite {
  return {
    chars: sprite.chars.map(flipAsciiLine),
    roles: sprite.roles.map((r) => r.split('').reverse().join('')),
  };
}

/**
 * Recognizable multi-line & single-line ASCII fish sprites aligned on a strict monospace grid.
 * Roles: '1'=primary, '2'=stripe/belly, '3'=eye, '4'=fin/tail accent.
 */
const SHARK_LEFT: AsciiSprite = {
  chars: [
    '        _/|        ',
    '       /  |      /|',
    "  .---/   '-----/| ",
    ' <  @    >>>  ===< ',
    '  \\_v^v____  ___\\| ',
    '       \\_/ \\/    \\|',
  ],
  roles: [
    '        111        ',
    '       1  1      11',
    '  11111   11111111 ',
    ' 1  3    444  1111 ',
    '  222222222  22211 ',
    '       222 22    11',
  ],
};

const SHARK_RIGHT: AsciiSprite = {
  chars: [
    '        |\\         ',
    '|\\      | \\        ',
    " |\\-----'  \\----.  ",
    ' >===  <<<    @  > ',
    ' |/___  ____v^v_/  ',
    '|/    \\/ \\_/       ',
  ],
  roles: [
    '        11         ',
    '11      1 1        ',
    ' 11111111  11111   ',
    ' 1111  444    3  1 ',
    ' 11222  222222222  ',
    '11    22 222       ',
  ],
};

const ANGEL_RIGHT: AsciiSprite = {
  chars: [
    '   _/|  ',
    '\\ / |.  ',
    ' >==@ > ',
    "/ \\ |'  ",
    '   \\|   ',
  ],
  roles: [
    '   444  ',
    '4 1 11  ',
    ' 4223 1 ',
    '4 1 11  ',
    '   44   ',
  ],
};

const CLOWN_RIGHT: AsciiSprite = {
  chars: [
    '  ,||--. ',
    '>< || o)>',
    "  '||--' ",
  ],
  roles: [
    '  122111 ',
    '41 22 134',
    '  122111 ',
  ],
};

const TANG_RIGHT: AsciiSprite = {
  chars: [
    ' ,--. ',
    '>< o)>',
    " '--' ",
  ],
  roles: [
    ' 1111 ',
    '41 341',
    ' 1111 ',
  ],
};

const MINNOW_RIGHT: AsciiSprite = {
  chars: ['><((o>'],
  roles: ['411131'],
};

const FISH_SPECS: FishSpec[] = [
  {
    id: 'shark-hero',
    species: 'shark',
    leftSprite: SHARK_LEFT,
    rightSprite: SHARK_RIGHT,
    width: 19,
    height: 6,
    homeXNorm: 0.54,
    homeYNorm: 0.50,
    zoneRadiusXNorm: 0.16,
    zoneRadiusYNorm: 0.06,
    driftSpeed: 0.9,
    feedSpeed: 1.75,
    zOrder: 3,
  },
  {
    id: 'angel-left',
    species: 'angel',
    leftSprite: flipSprite(ANGEL_RIGHT),
    rightSprite: ANGEL_RIGHT,
    width: 8,
    height: 5,
    homeXNorm: 0.21,
    homeYNorm: 0.26,
    zoneRadiusXNorm: 0.09,
    zoneRadiusYNorm: 0.07,
    driftSpeed: 0.7,
    feedSpeed: 1.55,
    zOrder: 2,
  },
  {
    id: 'clown-right',
    species: 'clown',
    leftSprite: flipSprite(CLOWN_RIGHT),
    rightSprite: CLOWN_RIGHT,
    width: 9,
    height: 3,
    homeXNorm: 0.78,
    homeYNorm: 0.74,
    zoneRadiusXNorm: 0.10,
    zoneRadiusYNorm: 0.07,
    driftSpeed: 0.65,
    feedSpeed: 1.5,
    zOrder: 4,
  },
  {
    id: 'tang-reef',
    species: 'tang',
    leftSprite: flipSprite(TANG_RIGHT),
    rightSprite: TANG_RIGHT,
    width: 6,
    height: 3,
    homeXNorm: 0.22,
    homeYNorm: 0.72,
    zoneRadiusXNorm: 0.09,
    zoneRadiusYNorm: 0.07,
    driftSpeed: 0.68,
    feedSpeed: 1.55,
    zOrder: 4,
  },
  {
    id: 'minnow-upper-1',
    species: 'minnow',
    leftSprite: flipSprite(MINNOW_RIGHT),
    rightSprite: MINNOW_RIGHT,
    width: 6,
    height: 1,
    homeXNorm: 0.78,
    homeYNorm: 0.17,
    zoneRadiusXNorm: 0.10,
    zoneRadiusYNorm: 0.05,
    driftSpeed: 0.85,
    feedSpeed: 1.8,
    zOrder: 1,
  },
  {
    id: 'minnow-upper-2',
    species: 'minnow',
    leftSprite: flipSprite(MINNOW_RIGHT),
    rightSprite: MINNOW_RIGHT,
    width: 6,
    height: 1,
    homeXNorm: 0.83,
    homeYNorm: 0.23,
    zoneRadiusXNorm: 0.10,
    zoneRadiusYNorm: 0.05,
    driftSpeed: 0.78,
    feedSpeed: 1.75,
    zOrder: 1,
  },
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function hexOrCssToRgba(color: string, alpha: number): string {
  if (color.startsWith('#')) {
    let hex = color.slice(1);
    if (hex.length === 3) {
      hex = hex.split('').map((c) => c + c).join('');
    }
    const n = parseInt(hex, 16);
    if (!Number.isNaN(n)) {
      const r = (n >> 16) & 255;
      const g = (n >> 8) & 255;
      const b = n & 255;
      return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
    }
  }
  return color;
}

function resolveFishRoleColor(
  species: FishSpec['species'],
  roleChar: string,
  cfg: AquariumLedConfig
): string {
  switch (species) {
    case 'shark':
      if (roleChar === '2') return cfg.sharkBelly;
      if (roleChar === '3') return cfg.sharkEye;
      if (roleChar === '4') return cfg.sharkTop;
      return cfg.sharkTop;
    case 'angel':
      if (roleChar === '2' || roleChar === '4') return cfg.angelFin;
      if (roleChar === '3') return cfg.sharkEye;
      return cfg.angelBody;
    case 'clown':
      if (roleChar === '2') return cfg.clownStripe;
      if (roleChar === '3') return cfg.sharkEye;
      return cfg.clownPrimary;
    case 'tang':
      if (roleChar === '3') return cfg.sharkEye;
      if (roleChar === '4') return cfg.angelFin;
      return cfg.schoolColors[1];
    case 'minnow':
      if (roleChar === '3') return cfg.sharkEye;
      if (roleChar === '4') return cfg.waterline;
      return cfg.schoolColors[0];
  }
}

/**
 * Pure 2D ASCII LED-Matrix Digital Aquarium (Canvas 2D monospace character grid).
 */
export default function DigitalAquarium({
  theme,
  isAmbientAudioOn,
  aquariumConfig,
  onFoodDropped,
  onFoodEaten,
}: DigitalAquariumProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bgCacheRef = useRef<{
    canvas: HTMLCanvasElement;
    key: string;
  } | null>(null);

  const [recentFeedPulse, setRecentFeedPulse] = useState(false);
  const feedPulseTimerRef = useRef<number | null>(null);

  const configRef = useRef<AquariumLedConfig>(aquariumConfig);
  configRef.current = aquariumConfig;
  const ambientAudioRef = useRef<boolean>(isAmbientAudioOn);
  ambientAudioRef.current = isAmbientAudioOn;
  const onFoodDroppedRef = useRef(onFoodDropped);
  onFoodDroppedRef.current = onFoodDropped;
  const onFoodEatenRef = useRef(onFoodEaten);
  onFoodEatenRef.current = onFoodEaten;

  const simRef = useRef<{
    cols: number;
    rows: number;
    cellW: number;
    cellH: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    fishes: FishState[];
    bubbles: Bubble[];
    plants: PlantCluster[];
    pellets: FoodPellet[];
    ripples: WaterRipple[];
    nextPelletId: number;
    time: number;
  } | null>(null);

  const computeBounds = useCallback((spec: FishSpec, cols: number, rows: number) => {
    const minCol = 1;
    const maxCol = Math.max(minCol, cols - spec.width - 1);
    const minRow = 1;
    const maxRow = Math.max(minRow, rows - spec.height - 2);

    const homeCol = clamp(
      Math.round(spec.homeXNorm * cols - spec.width * 0.5),
      minCol,
      maxCol
    );
    const homeRow = clamp(
      Math.round(spec.homeYNorm * rows - spec.height * 0.5),
      minRow,
      maxRow
    );
    const radX = Math.max(3, Math.round(spec.zoneRadiusXNorm * cols));
    const radY = Math.max(1, Math.round(spec.zoneRadiusYNorm * rows));

    return {
      minCol: clamp(homeCol - radX, minCol, maxCol),
      maxCol: clamp(homeCol + radX, minCol, maxCol),
      minRow: clamp(homeRow - radY, minRow, maxRow),
      maxRow: clamp(homeRow + radY, minRow, maxRow),
      homeCol,
      homeRow,
      globalMaxCol: maxCol,
      globalMaxRow: maxRow,
    };
  }, []);

  const initLayout = useCallback(
    (width: number, height: number, preserveFish: boolean) => {
      const w = Math.max(220, Math.floor(width));
      const h = Math.max(140, Math.floor(height));

      // Maintain readable ~44-62 columns and ~14-18 rows on every viewport
      const cellW = clamp(Math.floor(w / 50), 6, 9);
      const cellH = clamp(Math.floor(h / 16), 9, 13);
      const cols = Math.max(32, Math.floor((w - 8) / cellW));
      const rows = Math.max(13, Math.floor((h - 6) / cellH));
      const offsetX = Math.floor((w - cols * cellW) / 2);
      const offsetY = Math.floor((h - rows * cellH) / 2);

      const plantFractions = [0.06, 0.14, 0.68, 0.87, 0.93];
      const plants: PlantCluster[] = plantFractions
        .map((fx, idx) => ({
          baseCol: clamp(Math.round(fx * cols), 1, cols - 2),
          height: clamp(3 + ((idx * 2) % 4), 3, Math.max(3, Math.floor(rows * 0.36))),
          phase: idx * 1.4,
          colorIdx: (idx % 2 === 0 ? 0 : 1) as 0 | 1,
        }))
        .filter((p, i, arr) => i === 0 || Math.abs(p.baseCol - arr[i - 1].baseCol) >= 3);

      const prev = simRef.current;
      const fishes: FishState[] = FISH_SPECS.map((spec, idx) => {
        const b = computeBounds(spec, cols, rows);
        const old = preserveFish && prev ? prev.fishes.find((f) => f.spec.id === spec.id) : undefined;
        const startX = old ? clamp(old.x, 1, b.globalMaxCol) : b.homeCol;
        const startY = old ? clamp(old.y, 1, b.globalMaxRow) : b.homeRow;
        const facingRight = old ? old.facingRight : idx % 2 === 1;

        return {
          spec,
          x: startX,
          y: startY,
          targetX: clamp(startX + (facingRight ? 3 : -3), b.minCol, b.maxCol),
          targetY: startY,
          facingRight,
          isPaused: old ? old.isPaused : idx % 2 === 0,
          phaseTimer: old ? old.phaseTimer : randRange(1.5, 4.5),
          stepSpeed: spec.driftSpeed * randRange(0.8, 1.15),
          bobPhase: old ? old.bobPhase : randRange(0, Math.PI * 2),
          reactionDelay: randRange(0.35, 0.9),
          feedCooldown: 0,
        };
      });

      const bubbles: Bubble[] =
        preserveFish && prev && prev.bubbles.length > 0
          ? prev.bubbles.map((bub) => ({
              ...bub,
              col: clamp(bub.col, 2, cols - 3),
              row: clamp(bub.row, 1.5, rows - 2),
            }))
          : [0, 1, 2, 3].map((i) => ({
              col: clamp(Math.round((0.14 + i * 0.24) * cols), 2, cols - 3),
              row: randRange(2, rows - 2.5),
              speed: randRange(0.95, 1.55),
              wobblePhase: randRange(0, Math.PI * 2),
            }));

      simRef.current = {
        cols,
        rows,
        cellW,
        cellH,
        offsetX,
        offsetY,
        width: w,
        height: h,
        fishes,
        bubbles,
        plants,
        pellets: preserveFish && prev ? prev.pellets : [],
        ripples: preserveFish && prev ? prev.ripples : [],
        nextPelletId: prev?.nextPelletId ?? 1,
        time: prev?.time ?? 0,
      };
    },
    [computeBounds]
  );

  const dropFoodAt = useCallback(
    (normX: number) => {
      const sim = simRef.current;
      if (!sim) return;

      const centerCol = clamp(Math.round(normX * sim.cols), 2, sim.cols - 3);
      sim.ripples.push({ col: centerCol, age: 0, maxAge: 1.1 });

      const count = 2 + (sim.nextPelletId % 2);
      for (let i = 0; i < count; i++) {
        sim.pellets.push({
          id: sim.nextPelletId++,
          col: clamp(centerCol + (i - 1) * 1.1 + randRange(-0.4, 0.4), 1, sim.cols - 2),
          row: 1.0 + i * 0.35,
          vx: randRange(-0.22, 0.22),
          sinkSpeed: randRange(1.15, 1.65),
          age: 0,
          eaten: false,
        });
      }

      if (ambientAudioRef.current) {
        playAquariumFeedPlop();
      }
      onFoodDroppedRef.current?.();

      setRecentFeedPulse(true);
      if (feedPulseTimerRef.current) window.clearTimeout(feedPulseTimerRef.current);
      feedPulseTimerRef.current = window.setTimeout(() => {
        setRecentFeedPulse(false);
      }, 650);
    },
    []
  );

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    let reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const motionMq =
      typeof window !== 'undefined'
        ? window.matchMedia?.('(prefers-reduced-motion: reduce)')
        : null;
    const handleMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
    };
    motionMq?.addEventListener?.('change', handleMotionChange);

    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const syncSize = (preserveFish: boolean) => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(220, Math.floor(rect.width));
      const h = Math.max(140, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      initLayout(w, h, preserveFish);
    };

    syncSize(false);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncSize(true))
        : null;
    resizeObserver?.observe(container);

    const handleWinResize = () => syncSize(true);
    window.addEventListener('resize', handleWinResize);

    const getBackgroundCache = (
      w: number,
      h: number,
      cols: number,
      rows: number,
      cellW: number,
      cellH: number,
      offsetX: number,
      offsetY: number,
      cfg: AquariumLedConfig
    ) => {
      const key = `${w}x${h}:${cols}x${rows}:${cfg.matrixBg}:${cfg.unlitCell}:${dpr}`;
      if (bgCacheRef.current && bgCacheRef.current.key === key) {
        return bgCacheRef.current.canvas;
      }

      const off = document.createElement('canvas');
      off.width = Math.floor(w * dpr);
      off.height = Math.floor(h * dpr);
      const octx = off.getContext('2d', { alpha: false });
      if (octx) {
        octx.setTransform(dpr, 0, 0, dpr, 0, 0);
        octx.fillStyle = cfg.matrixBg;
        octx.fillRect(0, 0, w, h);

        // Draw clearly visible LED matrix grid of tiny unlit LED cells
        octx.fillStyle = cfg.unlitCell;
        const padX = Math.max(1, Math.floor(cellW * 0.16));
        const padY = Math.max(1, Math.floor(cellH * 0.16));
        const dotR = Math.max(0.85, Math.min(1.4, cellW * 0.16));

        for (let r = 0; r < rows; r++) {
          const y = offsetY + r * cellH;
          for (let c = 0; c < cols; c++) {
            const x = offsetX + c * cellW;
            // Subtle dark housing square around each pixel cell
            octx.globalAlpha = 0.28;
            octx.fillRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);
            // Tiny center unlit LED emitter pip
            octx.globalAlpha = 0.72;
            octx.beginPath();
            octx.arc(x + cellW * 0.5, y + cellH * 0.5, dotR, 0, Math.PI * 2);
            octx.fill();
          }
        }
        octx.globalAlpha = 1;

        // Subtle vertical & horizontal LED matrix pixel seams
        octx.strokeStyle = cfg.matrixBg;
        octx.lineWidth = Math.max(0.75, Math.min(1.1, padX * 0.6));
        for (let c = 0; c <= cols; c++) {
          const x = offsetX + c * cellW;
          octx.beginPath();
          octx.moveTo(x, offsetY);
          octx.lineTo(x, offsetY + rows * cellH);
          octx.stroke();
        }
        for (let r = 0; r <= rows; r++) {
          const y = offsetY + r * cellH;
          octx.beginPath();
          octx.moveTo(offsetX, y);
          octx.lineTo(offsetX + cols * cellW, y);
          octx.stroke();
        }
        void padY;
      }

      bgCacheRef.current = { canvas: off, key };
      return off;
    };

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;
      if (!sim || reducedMotion) return;

      sim.time += dt;

      // Ripples
      for (let i = sim.ripples.length - 1; i >= 0; i--) {
        sim.ripples[i].age += dt;
        if (sim.ripples[i].age >= sim.ripples[i].maxAge) {
          sim.ripples.splice(i, 1);
        }
      }

      // Food pellets sinking calmly
      for (let i = sim.pellets.length - 1; i >= 0; i--) {
        const p = sim.pellets[i];
        p.age += dt;
        if (p.eaten || p.age > 16) {
          sim.pellets.splice(i, 1);
          continue;
        }
        const seabedRow = sim.rows - 1.4;
        if (p.row < seabedRow) {
          p.row = Math.min(seabedRow, p.row + p.sinkSpeed * dt);
          p.col = clamp(p.col + (p.vx + Math.sin(sim.time * 1.4 + p.id) * 0.15) * dt, 1, sim.cols - 2);
        }
      }

      // Sparse slow rising bubbles
      for (const bub of sim.bubbles) {
        bub.row -= bub.speed * dt;
        if (bub.row < 0.8) {
          bub.row = sim.rows - 1.6 - randRange(0, 1.5);
          bub.col = clamp(Math.round(randRange(2, sim.cols - 3)), 2, sim.cols - 3);
          bub.speed = randRange(0.95, 1.55);
        }
      }

      // Calm territorial fish movement
      for (const fish of sim.fishes) {
        fish.feedCooldown = Math.max(0, fish.feedCooldown - dt);
        fish.bobPhase += dt * 0.9;

        const bounds = computeBounds(fish.spec, sim.cols, sim.rows);

        // Look for nearby active food pellet
        let targetPellet: FoodPellet | null = null;
        if (sim.pellets.length > 0 && fish.feedCooldown <= 0) {
          let bestDist = Infinity;
          for (const p of sim.pellets) {
            if (p.eaten) continue;
            const mouthX = fish.facingRight ? fish.x + fish.spec.width - 1 : fish.x + 1;
            const cy = fish.y + fish.spec.height * 0.5;
            const dist = Math.hypot(p.col - mouthX, (p.row - cy) * 1.4);
            if (dist < bestDist) {
              bestDist = dist;
              targetPellet = p;
            }
          }
        }

        if (targetPellet) {
          const desiredX = clamp(
            targetPellet.col - (fish.facingRight ? fish.spec.width - 1 : 1),
            1,
            bounds.globalMaxCol
          );
          const desiredY = clamp(
            targetPellet.row - fish.spec.height * 0.5,
            1,
            bounds.globalMaxRow
          );

          const dx = desiredX - fish.x;
          const dy = desiredY - fish.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 1.35) {
            targetPellet.eaten = true;
            fish.feedCooldown = 0.8;
            fish.isPaused = true;
            fish.phaseTimer = randRange(1.4, 2.8);
            onFoodEatenRef.current?.();
          } else {
            fish.isPaused = false;
            if (Math.abs(dx) > 0.6) {
              fish.facingRight = dx > 0;
            }
            const step = Math.min(dist, fish.spec.feedSpeed * dt);
            fish.x = clamp(fish.x + (dx / dist) * step, 1, bounds.globalMaxCol);
            fish.y = clamp(fish.y + (dy / dist) * step, 1, bounds.globalMaxRow);
          }
          continue;
        }

        // Standard peaceful territorial drifting + natural pauses
        fish.phaseTimer -= dt;
        if (fish.isPaused) {
          if (fish.phaseTimer <= 0) {
            fish.isPaused = false;
            // Pick a nearby local waypoint within this fish's territory
            const sameDirBias = Math.random() < 0.62 ? (fish.facingRight ? 1 : -1) : (fish.facingRight ? -1 : 1);
            const spanX = Math.max(2, Math.round((bounds.maxCol - bounds.minCol) * randRange(0.28, 0.72)));
            fish.targetX = clamp(fish.x + sameDirBias * spanX, bounds.minCol, bounds.maxCol);

            // Fallback flip if stuck near territory edge
            if (Math.abs(fish.targetX - fish.x) < 1.2) {
              fish.targetX = clamp(fish.x - sameDirBias * spanX, bounds.minCol, bounds.maxCol);
            }

            const spanY = Math.round(randRange(-1.2, 1.2));
            fish.targetY = clamp(bounds.homeRow + spanY, bounds.minRow, bounds.maxRow);
            fish.facingRight = fish.targetX >= fish.x;
            fish.stepSpeed = fish.spec.driftSpeed * randRange(0.75, 1.15);
            fish.phaseTimer = randRange(4.5, 9.5);
          }
        } else {
          const dx = fish.targetX - fish.x;
          const dy = fish.targetY - fish.y;
          const dist = Math.hypot(dx, dy);

          if (dist < 0.45 || fish.phaseTimer <= 0) {
            fish.x = clamp(Math.round(fish.x), bounds.minCol, bounds.maxCol);
            fish.y = clamp(Math.round(fish.y), bounds.minRow, bounds.maxRow);
            fish.isPaused = true;
            fish.phaseTimer = randRange(2.4, 6.4);
          } else {
            // Soft organic ease as fish nears its resting spot
            const ease = dist < 2.2 ? 0.55 + (dist / 2.2) * 0.45 : 1;
            const move = Math.min(dist, fish.stepSpeed * ease * dt);
            fish.x = clamp(fish.x + (dx / dist) * move, 1, bounds.globalMaxCol);
            fish.y = clamp(fish.y + (dy / dist) * move, 1, bounds.globalMaxRow);
          }
        }
      }
    };

    const renderFrame = () => {
      const sim = simRef.current;
      if (!sim) return;
      const cfg = configRef.current;
      const { cols, rows, cellW, cellH, offsetX, offsetY, width, height } = sim;

      // 1. Copy cached dark LED pixel matrix background
      const bg = getBackgroundCache(width, height, cols, rows, cellW, cellH, offsetX, offsetY, cfg);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bg, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 2. Build 2D character matrix cell buffer (clean occlusion, zero overlapping text)
      const grid: (GridCell | null)[][] = Array.from({ length: rows }, () =>
        new Array<GridCell | null>(cols).fill(null)
      );

      const putCell = (
        c: number,
        r: number,
        char: string,
        color: string,
        alpha = 1,
        glow = 0.7
      ) => {
        if (r < 0 || r >= rows || c < 0 || c >= cols || char === ' ') return;
        grid[r][c] = { char, color, alpha, glow };
      };

      // Layer A: Subtle Substrate (bottom row)
      const floorGlyphs = ['_', '.', '_', ':', '_', ','];
      for (let c = 0; c < cols; c++) {
        const ch = floorGlyphs[(c * 7 + 3) % floorGlyphs.length];
        putCell(c, rows - 1, ch, cfg.substrate, 0.78, 0.25);
      }

      // Layer B: Swaying Aquatic Plants rendered as ASCII/pixel glyphs
      for (const plant of sim.plants) {
        const pColor = cfg.plantColors[plant.colorIdx];
        for (let seg = 1; seg <= plant.height; seg++) {
          const r = rows - 1 - seg;
          if (r <= 1) break;
          const heightRatio = seg / plant.height;
          const sway = Math.round(Math.sin(sim.time * 0.55 + plant.phase - seg * 0.45) * 0.65 * heightRatio);
          const col = clamp(plant.baseCol + sway, 1, cols - 2);
          let ch = '|';
          if (seg === plant.height) {
            ch = sway >= 0 ? '*' : '+';
          } else if (seg % 2 === 1) {
            ch = sway > 0 ? ')' : '(';
          } else {
            ch = sway < 0 ? '/' : '\\';
          }
          putCell(col, r, ch, pColor, 0.84, 0.45);
        }
      }

      // Layer C: Subtle Waterline (row 0) + Surface Feed Ripples
      const waveStep = Math.floor(sim.time * 1.1);
      const wavePattern = ['~', '~', '-', '~', '≈', '~', '-', '.'];
      for (let c = 0; c < cols; c++) {
        const ch = wavePattern[(c + waveStep) % wavePattern.length];
        putCell(c, 0, ch, cfg.waterline, 0.76, 0.45);
      }
      for (const rip of sim.ripples) {
        const progress = rip.age / rip.maxAge;
        const spread = Math.round(1 + progress * 4);
        const ripAlpha = Math.max(0.2, 1 - progress);
        putCell(rip.col - spread, 0, '<', cfg.foodColor, ripAlpha, 0.75);
        putCell(rip.col + spread, 0, '>', cfg.foodColor, ripAlpha, 0.75);
        if (spread > 1) {
          putCell(rip.col, 0, progress < 0.5 ? 'v' : '~', cfg.foodColor, ripAlpha, 0.75);
        }
      }

      // Layer D: Tiny ASCII Bubbles
      for (const bub of sim.bubbles) {
        const r = Math.round(bub.row);
        const wobble = Math.round(Math.sin(sim.time * 1.2 + bub.wobblePhase) * 0.55);
        const c = clamp(Math.round(bub.col + wobble), 1, cols - 2);
        const ch = bub.row > rows * 0.65 ? '.' : bub.row > rows * 0.3 ? 'o' : '°';
        putCell(c, r, ch, cfg.bubbleColor, 0.85, 0.45);
      }

      // Layer E: Food Pellets
      for (const p of sim.pellets) {
        if (p.eaten) continue;
        const ch = Math.floor(sim.time * 3 + p.id) % 2 === 0 ? '*' : '•';
        putCell(Math.round(p.col), Math.round(p.row), ch, cfg.foodColor, 0.96, 0.85);
      }

      // Layer F: ASCII Fish sorted back-to-front by zOrder
      const sortedFish = [...sim.fishes].sort((a, b) => a.spec.zOrder - b.spec.zOrder);
      for (const fish of sortedFish) {
        const sprite = fish.facingRight ? fish.spec.rightSprite : fish.spec.leftSprite;
        const ox = clamp(Math.round(fish.x), 0, Math.max(0, cols - fish.spec.width));
        const subtleIdleBob = fish.isPaused ? Math.round(Math.sin(fish.bobPhase) * 0.35) : 0;
        const oy = clamp(Math.round(fish.y) + subtleIdleBob, 1, Math.max(1, rows - fish.spec.height - 1));

        for (let sr = 0; sr < sprite.chars.length; sr++) {
          const line = sprite.chars[sr];
          const roleLine = sprite.roles[sr] || '';
          for (let sc = 0; sc < line.length; sc++) {
            const ch = line[sc];
            if (ch === ' ') continue;
            const role = roleLine[sc] || '1';
            const color = resolveFishRoleColor(fish.spec.species, role, cfg);
            putCell(ox + sc, oy + sr, ch, color, 0.96, role === '3' ? 1.05 : 0.85);
          }
        }
      }

      // 3. Paint lit ASCII characters onto the physical LED matrix grid
      const fontSize = Math.max(8, Math.round(cellH * 0.88));
      ctx.font = `700 ${fontSize}px "JetBrains Mono", "Fira Code", "Cascadia Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (let r = 0; r < rows; r++) {
        const py = offsetY + r * cellH;
        for (let c = 0; c < cols; c++) {
          const cell = grid[r][c];
          if (!cell) continue;
          const px = offsetX + c * cellW;

          // Subtle LED cell phosphor pad illumination behind the active glyph
          ctx.shadowBlur = 0;
          ctx.fillStyle = hexOrCssToRgba(cell.color, 0.11 * cell.alpha);
          ctx.fillRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);

          // Crisp glowing monospace character glyph
          ctx.globalAlpha = cell.alpha;
          ctx.fillStyle = cell.color;
          const blur = Math.min(6, cfg.glowBlur * cell.glow);
          if (blur > 0) {
            ctx.shadowColor = cell.color;
            ctx.shadowBlur = blur;
          }
          ctx.fillText(cell.char, px + cellW * 0.5, py + cellH * 0.54);
        }
      }

      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;
    };

    // Throttled calm matrix cadence (~10 FPS saves CPU & enhances retro LED feel)
    const FRAME_INTERVAL_MS = 100;
    let rafId = 0;
    let lastSimTime = performance.now();
    let lastPaintTime = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastPaintTime < FRAME_INTERVAL_MS && lastPaintTime !== 0) return;

      const dt = Math.min(0.25, Math.max(0.01, (now - lastSimTime) / 1000));
      lastSimTime = now;
      lastPaintTime = now;

      stepSimulation(dt);
      renderFrame();
    };

    // Initial immediate paint
    renderFrame();
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleWinResize);
      motionMq?.removeEventListener?.('change', handleMotionChange);
      if (feedPulseTimerRef.current) window.clearTimeout(feedPulseTimerRef.current);
    };
  }, [computeBounds, initLayout]);

  const handlePointerFeed = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const normX = clamp((e.clientX - rect.left) / rect.width, 0.05, 0.95);
    dropFoodAt(normX);
  };

  return (
    <div
      onPointerDown={handlePointerFeed}
      role="button"
      tabIndex={0}
      aria-label="Interactive Digital Aquarium — Tap anywhere inside to drop fish food"
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          dropFoodAt(0.32 + Math.random() * 0.36);
        }
      }}
      className="relative w-full h-full min-h-[155px] rounded-2xl overflow-hidden cursor-crosshair select-none touch-manipulation transition-all"
      style={{
        backgroundColor: aquariumConfig.matrixBg,
        border: `1px solid ${aquariumConfig.matrixBezelBorder}`,
        boxShadow:
          theme === 'light'
            ? 'inset 0 0 18px rgba(0, 0, 0, 0.45), 0 2px 10px rgba(15, 23, 42, 0.14)'
            : 'inset 0 0 22px rgba(0, 0, 0, 0.55)',
      }}
    >
      {/* Pure 2D ASCII LED-Matrix Canvas */}
      <div ref={containerRef} id="aquarium-canvas-mount" className="w-full h-full">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Subtle Matrix Display Surface Sheen */}
      <div
        className="pointer-events-none absolute top-0 inset-x-0 h-3"
        style={{
          background: `linear-gradient(180deg, ${hexOrCssToRgba(
            aquariumConfig.waterline,
            0.14
          )} 0%, transparent 100%)`,
        }}
      />

      {/* Interactive Status Pill */}
      <div
        className="pointer-events-none absolute bottom-2 right-2.5 flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-black/65 border backdrop-blur-md text-[10px] font-mono"
        style={{
          borderColor: aquariumConfig.matrixBezelBorder,
          color: aquariumConfig.waterline,
        }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full transition-transform duration-300"
          style={{
            backgroundColor: recentFeedPulse
              ? aquariumConfig.foodColor
              : aquariumConfig.waterline,
            transform: recentFeedPulse ? 'scale(1.45)' : 'scale(1)',
          }}
        />
        <span>{recentFeedPulse ? 'Pellets dropped!' : 'Tap to feed'}</span>
      </div>
    </div>
  );
}
