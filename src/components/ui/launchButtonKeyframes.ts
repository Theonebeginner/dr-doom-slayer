export interface Pt {
  x: number;
  y: number;
}

export interface KeyframeSpec {
  strokes: Array<Array<[number, number]>>;
  thickness: number;
  alpha: number;
  centerFlash: number;
}

export interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  crimson: boolean;
}

export const PLASMA_COLORS = {
  greenGlow: '#00FF84',
  greenMidGlow: '#80FFBF',
  whiteCore: '#FFFFFF',
  crimsonGlow: '#FF2A4B',
};

export const STAGE_W = 500;
export const STAGE_H = 220;
export const CX = STAGE_W / 2;
export const CY = STAGE_H / 2;

const HALF_W = 160;
const HALF_H = 34;
const SKEW_X = 12;
export const TILT = -0.052;
const COS_T = Math.cos(TILT);
const SIN_T = Math.sin(TILT);

export function toStage(lx: number, ly: number): Pt {
  return {
    x: CX + lx * COS_T - ly * SIN_T,
    y: CY + lx * SIN_T + ly * COS_T,
  };
}

export function mapKeyPt([nx, ny]: [number, number]): Pt {
  const lx = nx * 176 - ny * 14;
  const ly = ny * 44;
  return toStage(lx, ly);
}

export const V_TL = toStage(-HALF_W + SKEW_X, -HALF_H);
export const V_TR = toStage(HALF_W + SKEW_X, -HALF_H);
export const V_BR = toStage(HALF_W - SKEW_X, HALF_H);
export const V_BL = toStage(-HALF_W - SKEW_X, HALF_H);

function polyPts(pts: Pt[]): string {
  return pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
}

export const WING_TR = polyPts([
  toStage(-36 + SKEW_X, -HALF_H - 9),
  toStage(HALF_W + SKEW_X + 18, -HALF_H - 11),
  toStage(HALF_W - SKEW_X + 9, HALF_H + 6),
  toStage(HALF_W - SKEW_X + 3, HALF_H + 3),
  toStage(HALF_W + SKEW_X + 10, -HALF_H - 6),
  toStage(-36 + SKEW_X, -HALF_H - 6),
]);

export const WING_TR_ECHO = polyPts([
  toStage(30 + SKEW_X, -HALF_H - 16),
  toStage(HALF_W + SKEW_X + 30, -HALF_H - 18),
  toStage(HALF_W - SKEW_X + 18, HALF_H - 4),
  toStage(HALF_W - SKEW_X + 14, HALF_H - 6),
  toStage(HALF_W + SKEW_X + 24, -HALF_H - 14),
  toStage(30 + SKEW_X, -HALF_H - 14),
]);

export const WING_BL = polyPts([
  toStage(-HALF_W + SKEW_X - 9, -HALF_H - 6),
  toStage(-HALF_W - SKEW_X - 18, HALF_H + 11),
  toStage(36 - SKEW_X, HALF_H + 9),
  toStage(36 - SKEW_X, HALF_H + 6),
  toStage(-HALF_W - SKEW_X - 10, HALF_H + 6),
  toStage(-HALF_W + SKEW_X - 3, -HALF_H - 3),
]);

export const WING_BL_ECHO = polyPts([
  toStage(-HALF_W + SKEW_X - 18, -HALF_H + 4),
  toStage(-HALF_W - SKEW_X - 30, HALF_H + 18),
  toStage(-30 - SKEW_X, HALF_H + 16),
  toStage(-30 - SKEW_X, HALF_H + 14),
  toStage(-HALF_W - SKEW_X - 24, HALF_H + 14),
  toStage(-HALF_W + SKEW_X - 14, -HALF_H + 6),
]);

export const LIGHTNING_KEYFRAMES: KeyframeSpec[] = [
  {
    strokes: [
      [[-0.92, -0.05], [-0.3, -1.55], [0.35, -0.58], [0.95, -0.95]],
      [[0.92, 0.05], [0.3, 1.55], [-0.35, 0.58], [-0.95, 0.95]],
    ],
    thickness: 2.35,
    alpha: 0.94,
    centerFlash: 0.12,
  },
  {
    strokes: [
      [[-0.96, 0.15], [-0.25, -1.62], [0.28, -0.45], [0.88, -0.82]],
      [[0.96, -0.15], [0.25, 1.62], [-0.28, 0.45], [-0.88, 0.82]],
    ],
    thickness: 2.25,
    alpha: 0.92,
    centerFlash: 0.1,
  },
  {
    strokes: [
      [[-1.05, 0.25], [-0.38, -1.48], [0.52, 0.05], [1.02, -0.65]],
      [[1.05, -0.25], [0.38, 1.48], [-0.52, -0.05], [-1.02, 0.65]],
    ],
    thickness: 1.9,
    alpha: 0.86,
    centerFlash: 0.08,
  },
  {
    strokes: [
      [[-1.08, -0.1], [-0.42, -1.85], [0.12, -0.78], [0.95, -1.15]],
      [[1.08, 0.1], [0.42, 1.85], [-0.12, 0.78], [-0.95, 1.15]],
      [[-0.85, 0.42], [-1.22, 0.05], [-0.68, -0.72]],
      [[0.85, -0.42], [1.22, -0.05], [0.68, 0.72]],
    ],
    thickness: 1.18,
    alpha: 0.84,
    centerFlash: 0.05,
  },
  {
    strokes: [
      [[-0.62, -0.6], [-1.25, -0.08], [-0.75, 0.28]],
      [[0.05, -1.45], [0.48, -1.88], [1.12, -0.18], [0.55, 0.82]],
      [[-0.05, 1.45], [-0.48, 1.88], [-1.12, 0.18], [-0.55, -0.82]],
    ],
    thickness: 1.05,
    alpha: 0.68,
    centerFlash: 0.0,
  },
  {
    strokes: [
      [[-0.72, -0.45], [-0.08, -1.78], [0.48, -1.25], [0.15, -0.68], [0.78, -0.18]],
      [[0.72, 0.45], [0.08, 1.78], [-0.48, 1.25], [-0.15, 0.68], [-0.78, 0.18]],
    ],
    thickness: 2.25,
    alpha: 0.95,
    centerFlash: 0.16,
  },
  {
    strokes: [
      [[-0.65, -0.72], [-0.02, -1.88], [0.42, -1.22], [0.04, -0.35], [0.85, 0.22]],
      [[0.75, 0.55], [0.15, 1.82], [-0.45, 1.15], [-0.12, 0.48]],
    ],
    thickness: 2.45,
    alpha: 0.98,
    centerFlash: 0.22,
  },
  {
    strokes: [
      [[0.18, -1.35], [-0.12, -1.92], [-0.58, -1.28], [0.02, 0.02], [0.58, 0.92], [0.08, 1.85], [-0.25, 1.52]],
      [[-0.95, 0.12], [-0.52, 0.92]],
      [[0.95, -0.12], [0.52, -0.92]],
    ],
    thickness: 2.85,
    alpha: 1.0,
    centerFlash: 0.42,
  },
  {
    strokes: [
      [[-0.12, -1.35], [-0.42, -1.78], [-0.72, -1.12], [-0.18, -0.32]],
      [[0.12, 1.35], [0.42, 1.78], [0.72, 1.12], [0.18, 0.32]],
    ],
    thickness: 2.2,
    alpha: 0.92,
    centerFlash: 0.14,
  },
  {
    strokes: [
      [[-0.88, 0.72], [-0.98, 0.05], [-0.15, -1.42], [0.42, -0.78]],
      [[0.88, -0.72], [0.98, -0.05], [0.15, 1.42], [-0.42, 0.78]],
    ],
    thickness: 1.55,
    alpha: 0.82,
    centerFlash: 0.06,
  },
  {
    strokes: [
      [[-0.98, 0.45], [-0.48, -0.82], [0.18, -0.38]],
      [[0.98, -0.45], [0.48, 0.82], [-0.18, 0.38]],
    ],
    thickness: 2.35,
    alpha: 0.94,
    centerFlash: 0.18,
  },
  {
    strokes: [
      [[-1.05, 0.15], [-0.42, -0.58], [0.12, 0.25], [0.68, 0.88], [0.95, -0.22]],
      [[-0.88, -0.48], [-0.22, -1.25], [0.35, -0.52], [-0.15, 0.65]],
    ],
    thickness: 2.55,
    alpha: 0.98,
    centerFlash: 0.35,
  },
  {
    strokes: [
      [[-1.1, -0.15], [-0.35, -1.1], [0.28, -0.52]],
      [[1.1, 0.15], [0.35, 1.1], [-0.28, 0.52]],
    ],
    thickness: 1.35,
    alpha: 0.76,
    centerFlash: 0.05,
  },
  {
    strokes: [
      [[-0.82, 0.22], [-0.18, -1.55], [0.35, -0.35], [0.95, -0.65]],
      [[0.82, -0.22], [0.18, 1.55], [-0.35, 0.35], [-0.95, 0.65]],
    ],
    thickness: 2.1,
    alpha: 0.9,
    centerFlash: 0.14,
  },
  {
    strokes: [
      [[-1.05, 0.18], [-0.15, -1.75], [0.28, -0.48], [0.95, -0.92], [0.58, 0.88]],
      [[1.05, -0.18], [0.15, 1.75], [-0.28, 0.48], [-0.95, 0.92], [-0.58, -0.88]],
    ],
    thickness: 1.55,
    alpha: 0.82,
    centerFlash: 0.08,
  },
  {
    strokes: [
      [[-0.95, 0.62], [-0.42, -1.65], [0.15, -0.25], [0.95, -1.05], [0.55, 0.95]],
      [[-0.18, -0.95], [-1.12, -0.22], [-0.28, 1.55], [0.85, 0.42]],
    ],
    thickness: 1.4,
    alpha: 0.85,
    centerFlash: 0.1,
  },
  {
    strokes: [
      [[0.22, -1.32], [-0.1, -1.92], [-0.56, -1.18], [0.04, 0.05], [0.56, 0.98], [0.06, 1.88], [-0.24, 1.48]],
    ],
    thickness: 2.85,
    alpha: 1.0,
    centerFlash: 0.42,
  },
  {
    strokes: [
      [[-0.08, -1.25], [-0.45, -1.88], [-0.82, -1.35], [0.15, 0.12], [0.68, 1.05], [0.05, 1.85]],
    ],
    thickness: 2.5,
    alpha: 0.96,
    centerFlash: 0.3,
  },
  {
    strokes: [
      [[-0.48, -1.32], [-0.15, -1.92], [0.28, -1.25], [-0.22, -0.32]],
      [[0.35, 0.65], [0.95, 0.25], [0.25, 1.38]],
    ],
    thickness: 2.05,
    alpha: 0.9,
    centerFlash: 0.12,
  },
  {
    strokes: [
      [[-0.85, -0.02], [-0.38, -1.38], [0.38, -0.65], [0.88, -0.85]],
      [[0.85, 0.02], [0.38, 1.38], [-0.38, 0.65], [-0.88, 0.85]],
    ],
    thickness: 2.2,
    alpha: 0.92,
    centerFlash: 0.12,
  },
];

export function computeTaperWidths(len: number): number[] {
  const widths: number[] = [];
  for (let i = 0; i < len; i++) {
    const f = len > 1 ? i / (len - 1) : 0.5;
    widths.push(Math.sin(f * Math.PI));
  }
  return widths;
}
