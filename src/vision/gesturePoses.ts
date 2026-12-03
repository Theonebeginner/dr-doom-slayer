import {
  ERASER_MAX_HOLD_SEC,
  metricDist,
  THUMB_FIRE_THRESHOLD,
  THUMB_REARM_THRESHOLD,
  type GestureState,
  type HandGestureOutput,
  type HandednessLabel,
  type Landmark3D,
} from './gestureTypes';

export function isFingerExtended(
  lm: Landmark3D[],
  tipIdx: number,
  pipIdx: number,
  palmLen: number,
  isWorld3D = false,
  aspectRatio = 1
): boolean {
  const tipToWrist = metricDist(lm, tipIdx, 0, isWorld3D, aspectRatio);
  const pipToWrist = metricDist(lm, pipIdx, 0, isWorld3D, aspectRatio);
  return tipToWrist > pipToWrist + palmLen * 0.08;
}

export function isFingerCurled(
  lm: Landmark3D[],
  tipIdx: number,
  mcpIdx: number,
  palmLen: number,
  isWorld3D = false,
  aspectRatio = 1
): boolean {
  const tipToWrist = metricDist(lm, tipIdx, 0, isWorld3D, aspectRatio);
  const mcpToWrist = metricDist(lm, mcpIdx, 0, isWorld3D, aspectRatio);
  return tipToWrist < mcpToWrist + palmLen * 0.33;
}

export function isFingerGunPose(
  lm: Landmark3D[],
  palmLen: number,
  isWorld3D = false,
  aspectRatio = 1
): boolean {
  const indexTipToWrist = metricDist(lm, 8, 0, isWorld3D, aspectRatio);
  const indexPipToWrist = metricDist(lm, 6, 0, isWorld3D, aspectRatio);
  const indexExt = indexTipToWrist > indexPipToWrist + palmLen * 0.04;
  const ringNotExt = !isFingerExtended(lm, 16, 14, palmLen, isWorld3D, aspectRatio);
  const pinkyNotExt = !isFingerExtended(lm, 20, 18, palmLen, isWorld3D, aspectRatio);
  return indexExt && ringNotExt && pinkyNotExt;
}

export function isClosedFist(
  lm: Landmark3D[],
  palmLen: number,
  isWorld3D = false,
  aspectRatio = 1
): boolean {
  const indexExt = isFingerExtended(lm, 8, 6, palmLen, isWorld3D, aspectRatio);
  if (indexExt) return false;
  const indexCurled = isFingerCurled(lm, 8, 5, palmLen, isWorld3D, aspectRatio);
  const middleCurled = isFingerCurled(lm, 12, 9, palmLen, isWorld3D, aspectRatio);
  const ringCurled = isFingerCurled(lm, 16, 13, palmLen, isWorld3D, aspectRatio);
  const pinkyCurled = isFingerCurled(lm, 20, 17, palmLen, isWorld3D, aspectRatio);
  const curledCount =
    (indexCurled ? 1 : 0) +
    (middleCurled ? 1 : 0) +
    (ringCurled ? 1 : 0) +
    (pinkyCurled ? 1 : 0);
  return curledCount >= 3 && indexCurled;
}

export function isOpenPalm(
  lm: Landmark3D[],
  palmLen: number,
  isWorld3D = false,
  aspectRatio = 1
): boolean {
  const indexExt = isFingerExtended(lm, 8, 6, palmLen, isWorld3D, aspectRatio);
  const middleExt = isFingerExtended(lm, 12, 10, palmLen, isWorld3D, aspectRatio);
  const ringExt = isFingerExtended(lm, 16, 14, palmLen, isWorld3D, aspectRatio);
  const pinkyExt = isFingerExtended(lm, 20, 18, palmLen, isWorld3D, aspectRatio);
  const thumbSpread = metricDist(lm, 4, 5, isWorld3D, aspectRatio) > palmLen * 0.45;
  return indexExt && middleExt && ringExt && pinkyExt && thumbSpread;
}

export function countExtendedFingers(
  lm: Landmark3D[],
  palmLen: number,
  isWorld3D = false,
  aspectRatio = 1
): number {
  return [
    isFingerExtended(lm, 8, 6, palmLen, isWorld3D, aspectRatio),
    isFingerExtended(lm, 12, 10, palmLen, isWorld3D, aspectRatio),
    isFingerExtended(lm, 16, 14, palmLen, isWorld3D, aspectRatio),
    isFingerExtended(lm, 20, 18, palmLen, isWorld3D, aspectRatio),
  ].filter(Boolean).length;
}

export function smoothShadowLandmarks(
  lm2D: Landmark3D[],
  mirrorX: boolean,
  prevShadow: Landmark3D[] | null
): Landmark3D[] {
  const targetShadow = lm2D.map((p) => ({
    x: mirrorX ? 1 - p.x : p.x,
    y: p.y,
    z: p.z,
  }));
  if (!prevShadow || prevShadow.length !== targetShadow.length) {
    return targetShadow;
  }
  const alpha = 0.56;
  return targetShadow.map((p, idx) => {
    const prev = prevShadow[idx];
    return {
      x: prev.x + (p.x - prev.x) * alpha,
      y: prev.y + (p.y - prev.y) * alpha,
      z: p.z,
    };
  });
}

export function buildMissingHandOutput(params: {
  withinGrace: boolean;
  predicted: boolean;
  lastAimX: number;
  lastAimY: number;
  lastHandedness: HandednessLabel;
  confidence: number;
  smoothedThumbRatio: number;
  triggerArmed: boolean;
  eraserHoldTimer: number;
  eraserCooldownTimer: number;
  quickDrawPrimed: boolean;
  missingDuration: number;
  shouldAutoPause: boolean;
  lastShadowLandmarks: Landmark3D[] | null;
}): HandGestureOutput {
  return {
    detected: params.withinGrace,
    gestureState: 'None',
    predicted: params.predicted || params.withinGrace,
    aimX: params.lastAimX,
    aimY: params.lastAimY,
    rawIndexX: params.lastAimX,
    rawIndexY: params.lastAimY,
    handedness: params.lastHandedness,
    confidence: params.withinGrace ? 0.6 : params.confidence,
    justFired: false,
    thumbRatio: params.smoothedThumbRatio,
    triggerArmed: params.triggerArmed,
    justReloaded: false,
    eraserActive: false,
    eraserEnergy: Math.max(0, 1 - params.eraserHoldTimer / ERASER_MAX_HOLD_SEC),
    eraserOnCooldown: params.eraserCooldownTimer > 0,
    justQuickDrew: false,
    justSelectedPower: null,
    fingerCount: 0,
    quickDrawPrimed: params.quickDrawPrimed,
    missingDuration: params.missingDuration,
    shouldAutoPause: params.shouldAutoPause,
    shadowLandmarks: params.withinGrace || params.predicted ? params.lastShadowLandmarks : null,
  };
}

export interface TriggerStateSlice {
  triggerArmed: boolean;
  thumbInitialized: boolean;
  smoothedThumbRatio: number;
  prevThumbRatio: number;
  peakThumbRatio: number;
  firedLowRatio: number;
  fireCooldownTimer: number;
  fireDebounceCount: number;
  preDropAimX: number;
  preDropAimY: number;
}

export function classifyRawGestureState(
  openPalm: boolean,
  closedFist: boolean,
  gunPose: boolean,
  thumbRatio: number
): GestureState {
  if (openPalm) return 'Palm';
  if (closedFist) return 'Fist';
  if (gunPose) return thumbRatio >= THUMB_FIRE_THRESHOLD ? 'ThumbUp' : 'Point';
  return thumbRatio >= THUMB_REARM_THRESHOLD ? 'ThumbUp' : 'Point';
}

export function stepThumbTriggerState(
  state: TriggerStateSlice,
  dt: number,
  gestureLm: Landmark3D[],
  palmLen: number,
  hasWorld3D: boolean,
  aspectRatio: number,
  openPalm: boolean,
  closedFist: boolean,
  nextAimX: number,
  nextAimY: number,
  debounceFrames = 1,
  gunPose = true
): boolean {
  const requiredFrames = Math.max(1, Math.round(debounceFrames));
  const d46 = metricDist(gestureLm, 4, 6, hasWorld3D, aspectRatio) / palmLen;
  const d45 = metricDist(gestureLm, 4, 5, hasWorld3D, aspectRatio) / palmLen;
  const d49 = metricDist(gestureLm, 4, 9, hasWorld3D, aspectRatio) / palmLen;
  const rawThumbRatio = Math.min(d46, Math.max(d45, d49 * 0.72));

  if (!state.thumbInitialized) {
    state.thumbInitialized = true;
    state.smoothedThumbRatio = state.prevThumbRatio = state.peakThumbRatio = rawThumbRatio;
    state.fireDebounceCount = 0;
    state.preDropAimX = nextAimX;
    state.preDropAimY = nextAimY;
    // Prevent accidental shots when a hand enters the frame already relaxed/tucked
    state.triggerArmed = rawThumbRatio >= THUMB_FIRE_THRESHOLD;
    state.firedLowRatio = rawThumbRatio;
  } else {
    state.prevThumbRatio = state.smoothedThumbRatio;
    const alpha = rawThumbRatio > state.smoothedThumbRatio ? 0.88 : 0.80;
    state.smoothedThumbRatio = state.smoothedThumbRatio * (1 - alpha) + rawThumbRatio * alpha;
  }

  const thumbDropVelocity = (state.prevThumbRatio - state.smoothedThumbRatio) / dt;
  state.peakThumbRatio = state.smoothedThumbRatio > state.peakThumbRatio
    ? state.smoothedThumbRatio
    : Math.max(state.smoothedThumbRatio, state.peakThumbRatio - dt * 0.25);

  if (thumbDropVelocity < 0.9) {
    state.preDropAimX = nextAimX;
    state.preDropAimY = nextAimY;
  }

  if (!state.triggerArmed) {
    state.firedLowRatio = Math.min(state.firedLowRatio, state.smoothedThumbRatio);
  }

  const liftedBack =
    state.smoothedThumbRatio >= THUMB_REARM_THRESHOLD ||
    (state.smoothedThumbRatio >= 0.43 && state.smoothedThumbRatio - state.firedLowRatio >= 0.07) ||
    (state.smoothedThumbRatio >= 0.41 && state.smoothedThumbRatio - state.firedLowRatio >= 0.12);

  if (gunPose && !openPalm && !closedFist) {
    const wasCocked = state.peakThumbRatio >= 0.42;
    const crossed = wasCocked && state.smoothedThumbRatio < THUMB_FIRE_THRESHOLD;
    const hardCrossed = state.smoothedThumbRatio < THUMB_FIRE_THRESHOLD - 0.04;
    const sharpDrop =
      state.peakThumbRatio >= 0.44 &&
      state.smoothedThumbRatio < 0.56 &&
      state.peakThumbRatio - state.smoothedThumbRatio >= 0.08 &&
      thumbDropVelocity > 1.65;
    const relDrop =
      state.peakThumbRatio >= 0.45 &&
      state.smoothedThumbRatio < 0.56 &&
      state.peakThumbRatio - state.smoothedThumbRatio >= 0.12;
    const holdingDrop =
      state.fireDebounceCount > 0 &&
      state.smoothedThumbRatio < THUMB_REARM_THRESHOLD &&
      state.peakThumbRatio - state.smoothedThumbRatio >= 0.08;
    const fireSignal = crossed || hardCrossed || sharpDrop || relDrop || holdingDrop;

    if (state.triggerArmed && state.fireCooldownTimer <= 0 && fireSignal) {
      state.fireDebounceCount += 1;
      if (state.fireDebounceCount >= requiredFrames) {
        state.fireDebounceCount = 0;
        state.triggerArmed = false;
        state.firedLowRatio = state.smoothedThumbRatio;
        state.fireCooldownTimer = 0.09;
        return true;
      }
    } else {
      state.fireDebounceCount = 0;
      if (!state.triggerArmed && liftedBack) {
        state.triggerArmed = true;
        state.peakThumbRatio = state.smoothedThumbRatio;
      }
    }
  } else {
    state.fireDebounceCount = 0;
    if (!state.triggerArmed && liftedBack) {
      state.triggerArmed = true;
      state.peakThumbRatio = state.smoothedThumbRatio;
    }
  }
  return false;
}
