export interface Landmark3D {
  x: number;
  y: number;
  z?: number;
}

export type HandednessLabel = 'Left' | 'Right';

/** Explicit formal gesture state machine states */
export type GestureState = 'None' | 'ThumbUp' | 'Point' | 'Fist' | 'Palm';

export interface DetectedHandFrame {
  /** Normalized 2D image-space landmarks (0..1) used for aiming projection */
  landmarks: Landmark3D[];
  /** Optional true 3D metric world landmarks (meters) from MediaPipe */
  worldLandmarks?: Landmark3D[];
  /** Video frame width/height ratio (e.g. 16/9 or 4/3) for aspect-correct 2D fallback math */
  aspectRatio?: number;
  handedness: HandednessLabel;
  confidence: number;
}

export interface HandGestureOutput {
  detected: boolean;
  /** Formal debounced gesture state machine output */
  gestureState: GestureState;
  /** True when predicting trajectory via momentum for up to 3 blurred frames */
  predicted: boolean;
  aimX: number;
  aimY: number;
  rawIndexX: number;
  rawIndexY: number;
  handedness: HandednessLabel;
  confidence: number;
  justFired: boolean;
  thumbRatio: number;
  triggerArmed: boolean;
  justReloaded: boolean;
  eraserActive: boolean;
  eraserEnergy: number;
  eraserOnCooldown: boolean;
  justQuickDrew: boolean;
  /** One-shot camera command after a stable finger-count pose (1..5). */
  justSelectedPower?: number | null;
  /** Number of raised fingers in the latest frame, for camera UI feedback. */
  fingerCount?: number;
  quickDrawPrimed: boolean;
  missingDuration: number;
  shouldAutoPause: boolean;
  shadowLandmarks: Landmark3D[] | null;
}

export const THUMB_FIRE_THRESHOLD = 0.40;
export const THUMB_REARM_THRESHOLD = 0.46;
export const SHAKE_RELOAD_VELOCITY = 1.35;
export const FIST_HOLD_RELOAD_SEC = 0.55;
export const ERASER_MAX_HOLD_SEC = 1.5;
export const ERASER_COOLDOWN_SEC = 3.0;
export const QUICK_DRAW_ABSENT_SEC = 1.5;
export const AUTO_PAUSE_MISSING_SEC = 2.5;
export const MAX_MOMENTUM_FRAMES = 3;
export const PRESENCE_GRACE_SEC = 0.25;

export function dist2D(a: Landmark3D, b: Landmark3D, aspectRatio = 1): number {
  const dx = (a.x - b.x) * aspectRatio;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function dist3D(a: Landmark3D, b: Landmark3D): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z ?? 0) - (b.z ?? 0);
  return Math.hypot(dx, dy, dz);
}

export function metricDist(
  lm: Landmark3D[],
  idxA: number,
  idxB: number,
  isWorld3D: boolean,
  aspectRatio: number
): number {
  return isWorld3D
    ? dist3D(lm[idxA], lm[idxB])
    : dist2D(lm[idxA], lm[idxB], aspectRatio);
}

export function computePalmLength(
  lm: Landmark3D[],
  isWorld3D = false,
  aspectRatio = 1
): number {
  if (lm.length < 21) return 0.1;
  const d = metricDist(lm, 0, 9, isWorld3D, aspectRatio);
  return Math.max(d, isWorld3D ? 0.035 : 0.018);
}

export function mapWristComfortBox(
  rawX: number,
  rawY: number,
  sensitivity = 1.0,
  mirrorX = true,
  apparentPalm2D?: number
): { x: number; y: number } {
  const mirroredX = mirrorX ? 1 - rawX : rawX;
  const clampedSens = Math.max(0.6, Math.min(1.5, sensitivity));

  let distanceBoost = 1.0;
  if (apparentPalm2D !== undefined && apparentPalm2D > 0 && apparentPalm2D < 0.11) {
    distanceBoost = Math.min(1.45, 0.11 / Math.max(apparentPalm2D, 0.055));
  }

  const boxSpan = Math.max(0.22, Math.min(0.68, 0.4 / (clampedSens * distanceBoost)));
  const half = boxSpan * 0.5;
  const x = (mirroredX - (0.5 - half)) / boxSpan;
  const y = (rawY - (0.5 - half)) / boxSpan;
  return {
    x: Math.max(0, Math.min(1, x)),
    y: Math.max(0, Math.min(1, y)),
  };
}

export function computeHandArea(lm: Landmark3D[]): number {
  if (lm.length === 0) return 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < lm.length; i++) {
    const p = lm[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return Math.max(0, (maxX - minX) * (maxY - minY));
}

export function selectPrimaryHands(
  hands: DetectedHandFrame[],
  maxHands: number
): DetectedHandFrame[] {
  if (hands.length <= maxHands) return hands;
  return [...hands]
    .sort((a, b) => computeHandArea(b.landmarks) - computeHandArea(a.landmarks))
    .slice(0, maxHands);
}
