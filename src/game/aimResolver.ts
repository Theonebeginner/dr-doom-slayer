import type { GameMode, UserSettings } from '../types/settings';
import {
  AUTO_PAUSE_MISSING_SEC,
  ERASER_COOLDOWN_SEC,
  ERASER_MAX_HOLD_SEC,
  type HandednessLabel,
} from '../vision/gestureEngine';
import type { WebcamSnapshot } from '../vision/webcamTracker';
import type { AimPoint } from './types';

export interface ResolvedFrameInput {
  eraserActive: boolean;
  eraserX: number;
  eraserY: number;
  eraserEnergy: number;
  eraserOnCooldown: boolean;
  handHolstered: boolean;
  handMissing: boolean;
  handMissingCountdownSec: number | null;
}

export function pushAimTrail(aim: AimPoint): void {
  aim.trail.push({ x: aim.x, y: aim.y });
  if (aim.trail.length > 7) {
    aim.trail.shift();
  }
}

function easeRecoilSpring(current: number, dt: number): number {
  if (current <= 0.004) return 0;
  return current * Math.exp(-7.2 * dt);
}

export function resolveWebcamFrameInput(
  dt: number,
  mode: GameMode,
  settings: UserSettings,
  webcamSnap: WebcamSnapshot,
  aimPoints: AimPoint[],
  resumeGraceTimer: number,
  isQuickDrawActive: boolean,
  callbacks: {
    onHandSideChange: (side: HandednessLabel) => void;
    onPowerSelect?: (slot: number) => void;
    onReload: () => void;
    onQuickDraw: () => void;
    onFire: (handIdx: number, x: number, y: number) => void;
    onAutoPause: (reason: string) => void;
  }
): ResolvedFrameInput | null {
  const hands = [webcamSnap.primaryHand, webcamSnap.secondaryHand];
  const count = mode === 'dual' ? 2 : 1;
  let eraserActive = false;
  let eraserX = aimPoints[0]?.x ?? 0.5;
  let eraserY = aimPoints[0]?.y ?? 0.5;
  let handHolstered = false;

  for (let i = 0; i < count; i++) {
    const h = hands[i];
    const aim = aimPoints[i];
    if (!aim) continue;
    aim.recoil = easeRecoilSpring(aim.recoil, dt);

    if (h) {
      aim.detected = h.detected || h.predicted;
      aim.predicted = h.predicted;
      aim.x = h.aimX;
      aim.y = h.aimY;
      aim.shadowLandmarks = h.shadowLandmarks;

      if (i === 0 && h.detected && settings.handPreference === 'auto') {
        callbacks.onHandSideChange(h.handedness);
      }
      if (i === 0 && h.justSelectedPower != null) callbacks.onPowerSelect?.(h.justSelectedPower);
      if (h.justReloaded) callbacks.onReload();
      if (h.justQuickDrew && (isQuickDrawActive || mode === 'showdown')) {
        callbacks.onQuickDraw();
      }
      if (h.justFired) callbacks.onFire(i, h.aimX, h.aimY);
      if (h.eraserActive) {
        eraserActive = true;
        eraserX = h.aimX;
        eraserY = h.aimY;
      }
      if (i === 0) {
        handHolstered = !h.detected && h.missingDuration > 0.25;
        if (
          h.shouldAutoPause &&
          resumeGraceTimer <= 0 &&
          mode !== 'showdown' &&
          !isQuickDrawActive
        ) {
          callbacks.onAutoPause(
            `Hand left camera view for ${AUTO_PAUSE_MISSING_SEC.toFixed(1)}s — auto-paused so you never lose a run.`
          );
          return null;
        }
      }
    }
    pushAimTrail(aim);
  }

  const ph = webcamSnap.primaryHand;
  const handMissing = !aimPoints[0].detected;
  const handMissingCountdownSec =
    handMissing && ph && resumeGraceTimer <= 0 && mode !== 'showdown' && !isQuickDrawActive
      ? Math.max(0, Math.round((AUTO_PAUSE_MISSING_SEC - ph.missingDuration) * 10) / 10)
      : null;

  return {
    eraserActive,
    eraserX,
    eraserY,
    eraserEnergy: ph?.eraserEnergy ?? 1,
    eraserOnCooldown: Boolean(ph?.eraserOnCooldown),
    handHolstered,
    handMissing,
    handMissingCountdownSec,
  };
}

export function resolveMouseFrameInput(
  dt: number,
  mode: GameMode,
  mouseNormX: number,
  mouseNormY: number,
  keysPressed: ReadonlySet<string>,
  aimPoints: AimPoint[],
  shieldState: { held: boolean; timer: number; cooldown: number }
): ResolvedFrameInput {
  let eraserActive = false;
  if (shieldState.cooldown > 0) {
    shieldState.cooldown = Math.max(0, shieldState.cooldown - dt);
  }
  if (shieldState.held && shieldState.cooldown <= 0) {
    shieldState.timer += dt;
    if (shieldState.timer >= ERASER_MAX_HOLD_SEC) {
      shieldState.timer = ERASER_MAX_HOLD_SEC;
      shieldState.cooldown = ERASER_COOLDOWN_SEC;
      shieldState.held = false;
    } else {
      eraserActive = true;
    }
  } else if (shieldState.cooldown <= 0 && shieldState.timer > 0) {
    shieldState.timer = Math.max(0, shieldState.timer - dt * 0.9);
  }

  const aim0 = aimPoints[0];
  aim0.detected = true;
  aim0.predicted = false;
  aim0.x = mouseNormX;
  aim0.y = mouseNormY;
  aim0.recoil = easeRecoilSpring(aim0.recoil, dt);
  aim0.shadowLandmarks = null;
  pushAimTrail(aim0);

  if (mode === 'dual' && aimPoints[1]) {
    const aim1 = aimPoints[1];
    aim1.detected = true;
    aim1.x = Math.min(0.95, mouseNormX + 0.08);
    aim1.y = mouseNormY;
    aim1.recoil = easeRecoilSpring(aim1.recoil, dt);
    pushAimTrail(aim1);
  }

  const handHolstered = keysPressed.has('KeyQ') || mouseNormY >= 0.84;
  const eraserOnCooldown = shieldState.cooldown > 0;
  const eraserEnergy = eraserOnCooldown
    ? 1 - shieldState.cooldown / ERASER_COOLDOWN_SEC
    : Math.max(0, 1 - shieldState.timer / ERASER_MAX_HOLD_SEC);

  return {
    eraserActive,
    eraserX: mouseNormX,
    eraserY: mouseNormY,
    eraserEnergy,
    eraserOnCooldown,
    handHolstered,
    handMissing: false,
    handMissingCountdownSec: null,
  };
}
