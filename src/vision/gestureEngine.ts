import {
  buildMissingHandOutput,
  classifyRawGestureState,
  countExtendedFingers,
  isClosedFist,
  isFingerCurled,
  isFingerExtended,
  isFingerGunPose,
  isOpenPalm,
  smoothShadowLandmarks,
  stepThumbTriggerState,
  type TriggerStateSlice,
} from './gesturePoses';
import { GestureStateMachine } from './gestureStateMachine';
import {
  AUTO_PAUSE_MISSING_SEC,
  computeHandArea,
  computePalmLength,
  dist2D,
  dist3D,
  ERASER_COOLDOWN_SEC,
  ERASER_MAX_HOLD_SEC,
  FIST_HOLD_RELOAD_SEC,
  mapWristComfortBox,
  MAX_MOMENTUM_FRAMES,
  PRESENCE_GRACE_SEC,
  QUICK_DRAW_ABSENT_SEC,
  selectPrimaryHands,
  SHAKE_RELOAD_VELOCITY,
  THUMB_FIRE_THRESHOLD,
  THUMB_REARM_THRESHOLD,
  type DetectedHandFrame,
  type GestureState,
  type HandednessLabel,
  type HandGestureOutput,
  type Landmark3D,
} from './gestureTypes';
import { OneEuroFilter2D } from './oneEuroFilter';

export type { DetectedHandFrame, GestureState, HandednessLabel, HandGestureOutput, Landmark3D };
export {
  AUTO_PAUSE_MISSING_SEC, computeHandArea, computePalmLength, dist2D, dist3D,
  ERASER_COOLDOWN_SEC, ERASER_MAX_HOLD_SEC, FIST_HOLD_RELOAD_SEC, GestureStateMachine,
  isClosedFist, isFingerCurled, isFingerExtended, isFingerGunPose, isOpenPalm,
  mapWristComfortBox, MAX_MOMENTUM_FRAMES, PRESENCE_GRACE_SEC, QUICK_DRAW_ABSENT_SEC,
  selectPrimaryHands, SHAKE_RELOAD_VELOCITY, THUMB_FIRE_THRESHOLD, THUMB_REARM_THRESHOLD,
  countExtendedFingers,
};

export interface GestureUpdateOptions {
  sensitivity?: number;
  allowQuickDraw?: boolean;
  mirrorX?: boolean;
  minCutoff?: number;
  beta?: number;
  debounceFrames?: number;
  poseDebounceFrames?: number;
}

export class SingleHandGestureTracker {
  private readonly filter = new OneEuroFilter2D(1.6, 3.2, 1.0);
  private readonly stateMachine = new GestureStateMachine();
  private readonly trig: TriggerStateSlice = {
    triggerArmed: true,
    thumbInitialized: false,
    smoothedThumbRatio: 0.75,
    prevThumbRatio: 0.75,
    peakThumbRatio: 0.75,
    firedLowRatio: 0.4,
    fireCooldownTimer: 0,
    fireDebounceCount: 0,
    preDropAimX: 0.5,
    preDropAimY: 0.5,
  };

  private lastAimX = 0.5;
  private lastAimY = 0.5;
  private velX = 0;
  private velY = 0;
  private lastWrist: Landmark3D | null = null;
  private smoothedPalm2D = 0.15;
  private lastTimestampSec: number | null = null;

  private reloadCooldownTimer = 0;
  private fistHoldTimer = 0;
  private fistMemoryTimer = 0;
  private eraserHoldTimer = 0;
  private eraserCooldownTimer = 0;

  private missingDuration = 0;
  private missingFrames = 0;
  private hasSeenHand = false;
  private quickDrawPrimed = false;
  private lastHandedness: HandednessLabel = 'Right';
  private lastShadowLandmarks: Landmark3D[] | null = null;
  private powerPoseCandidate = 0;
  private powerPoseHoldSec = 0;
  private powerPoseReleaseSec = 0;
  private lastPowerSelection = 0;
  private sinceFireSec = 10;

  resetPresenceTimers(): void {
    this.missingDuration = 0;
    this.missingFrames = 0;
    this.hasSeenHand = false;
    this.trig.thumbInitialized = false;
    this.trig.fireDebounceCount = 0;
    this.sinceFireSec = 10;
    this.quickDrawPrimed = false;
    this.resetPowerSelection();
  }

  private resetPowerSelection(): void {
    this.powerPoseCandidate = 0;
    this.powerPoseHoldSec = 0;
    this.powerPoseReleaseSec = 0;
    this.lastPowerSelection = 0;
  }

  reset(): void {
    this.filter.reset();
    this.stateMachine.reset();
    Object.assign(this.trig, {
      triggerArmed: true, thumbInitialized: false, smoothedThumbRatio: 0.75,
      prevThumbRatio: 0.75, peakThumbRatio: 0.75, firedLowRatio: 0.4,
      fireCooldownTimer: 0, fireDebounceCount: 0, preDropAimX: 0.5, preDropAimY: 0.5,
    });
    this.velX = this.velY = 0;
    this.lastWrist = null;
    this.smoothedPalm2D = 0.15;
    this.lastTimestampSec = null;
    this.reloadCooldownTimer = this.fistHoldTimer = this.fistMemoryTimer = 0;
    this.eraserHoldTimer = this.eraserCooldownTimer = 0;
    this.missingDuration = this.missingFrames = 0;
    this.hasSeenHand = this.quickDrawPrimed = false;
    this.lastShadowLandmarks = null;
    this.sinceFireSec = 10;
    this.resetPowerSelection();
  }

  update(
    hand: DetectedHandFrame | null,
    timestampSec: number,
    options: GestureUpdateOptions = {}
  ): HandGestureOutput {
    if (options.minCutoff !== undefined || options.beta !== undefined) {
      this.filter.setParams(options.minCutoff ?? 1.6, options.beta ?? 3.2);
    }
    const sensitivity = options.sensitivity ?? 1.0;
    const mirrorX = options.mirrorX ?? true;
    const dt = this.lastTimestampSec === null ? 1 / 30 : Math.max(0.001, Math.min(0.1, timestampSec - this.lastTimestampSec));
    this.lastTimestampSec = timestampSec;

    this.reloadCooldownTimer = Math.max(0, this.reloadCooldownTimer - dt);
    this.trig.fireCooldownTimer = Math.max(0, this.trig.fireCooldownTimer - dt);
    this.eraserCooldownTimer = Math.max(0, this.eraserCooldownTimer - dt);
    this.fistMemoryTimer = Math.max(0, this.fistMemoryTimer - dt);
    this.sinceFireSec += dt;

    if (!hand || hand.landmarks.length < 21 || hand.confidence < 0.05) {
      this.stateMachine.reset();
      return this.handleMissingHand(dt, hand?.confidence ?? 0, Boolean(options.allowQuickDraw));
    }

    this.hasSeenHand = true;
    const lm2D = hand.landmarks;
    const aspectRatio = hand.aspectRatio ?? 1;
    const hasWorld3D = Boolean(hand.worldLandmarks && hand.worldLandmarks.length >= 21);
    const gestureLm = hasWorld3D ? hand.worldLandmarks! : lm2D;

    const palmLen = computePalmLength(gestureLm, hasWorld3D, aspectRatio);
    this.smoothedPalm2D = this.smoothedPalm2D * 0.82 + computePalmLength(lm2D, false, aspectRatio) * 0.18;
    this.lastHandedness = hand.handedness;

    const rawAimX = lm2D[8].x * 0.48 + lm2D[7].x * 0.28 + lm2D[5].x * 0.24;
    const rawAimY = lm2D[8].y * 0.48 + lm2D[7].y * 0.28 + lm2D[5].y * 0.24;
    const mapped = mapWristComfortBox(rawAimX, rawAimY, sensitivity, mirrorX, hasWorld3D ? this.smoothedPalm2D : undefined);
    const filtered = this.filter.filter(mapped.x, mapped.y, timestampSec);
    const nextAimX = filtered.x;
    const nextAimY = filtered.y;

    this.velX = (nextAimX - this.lastAimX) / dt;
    this.velY = (nextAimY - this.lastAimY) / dt;
    this.lastAimX = nextAimX;
    this.lastAimY = nextAimY;

    const wasPrimedForQuickDraw = this.quickDrawPrimed;
    this.missingFrames = 0;
    this.missingDuration = 0;

    const openPalm = isOpenPalm(gestureLm, palmLen, hasWorld3D, aspectRatio);
    const closedFist = isClosedFist(gestureLm, palmLen, hasWorld3D, aspectRatio);
    const gunPose = isFingerGunPose(gestureLm, palmLen, hasWorld3D, aspectRatio);
    const fingerCount = openPalm ? 5 : countExtendedFingers(gestureLm, palmLen, hasWorld3D, aspectRatio);

    const justQuickDrew = wasPrimedForQuickDraw && gunPose;
    if (wasPrimedForQuickDraw) this.quickDrawPrimed = false;

    const eraserActive = this.updateEraserState(dt, openPalm);
    const justReloaded = this.updateReloadState(dt, lm2D[0], closedFist, aspectRatio);
    const justFired = stepThumbTriggerState(
      this.trig, dt, gestureLm, palmLen, hasWorld3D, aspectRatio,
      openPalm, closedFist, nextAimX, nextAimY, options.debounceFrames ?? 1, gunPose
    );
    if (justFired) this.sinceFireSec = 0;
    const selectionSlot =
      fingerCount === 1
        ? (!this.trig.triggerArmed && this.trig.smoothedThumbRatio < THUMB_FIRE_THRESHOLD && this.sinceFireSec >= 0.85 ? 1 : 0)
        : fingerCount === 2
          ? (this.trig.smoothedThumbRatio < THUMB_REARM_THRESHOLD && this.sinceFireSec >= 0.65 ? 2 : 0)
          : fingerCount;
    const justSelectedPower = this.updatePowerSelection(dt, selectionSlot);

    const rawPose = classifyRawGestureState(openPalm, closedFist, gunPose, this.trig.smoothedThumbRatio);
    const gestureState = this.stateMachine.step(rawPose, options.poseDebounceFrames ?? 2);
    this.lastShadowLandmarks = smoothShadowLandmarks(lm2D, mirrorX, this.lastShadowLandmarks);

    const eraserEnergy =
      this.eraserCooldownTimer > 0
        ? 1 - this.eraserCooldownTimer / ERASER_COOLDOWN_SEC
        : Math.max(0, 1 - this.eraserHoldTimer / ERASER_MAX_HOLD_SEC);

    return {
      detected: true,
      gestureState,
      predicted: false,
      aimX: justFired ? this.trig.preDropAimX * 0.7 + nextAimX * 0.3 : nextAimX,
      aimY: justFired ? this.trig.preDropAimY * 0.7 + nextAimY * 0.3 : nextAimY,
      rawIndexX: mapped.x,
      rawIndexY: mapped.y,
      handedness: hand.handedness,
      confidence: hand.confidence,
      justFired,
      thumbRatio: this.trig.smoothedThumbRatio,
      triggerArmed: this.trig.triggerArmed,
      justReloaded,
      eraserActive,
      eraserEnergy,
      eraserOnCooldown: this.eraserCooldownTimer > 0,
      justQuickDrew,
      justSelectedPower,
      fingerCount,
      quickDrawPrimed: false,
      missingDuration: 0,
      shouldAutoPause: false,
      shadowLandmarks: this.lastShadowLandmarks,
    };
  }

  private updatePowerSelection(dt: number, slot: number): number | null {
    if (slot < 1 || slot > 5) {
      this.powerPoseCandidate = 0;
      this.powerPoseHoldSec = 0;
      this.powerPoseReleaseSec += dt;
      if (this.powerPoseReleaseSec >= 0.24) this.lastPowerSelection = 0;
      return null;
    }

    this.powerPoseReleaseSec = 0;
    if (slot !== this.powerPoseCandidate) {
      this.powerPoseCandidate = slot;
      this.powerPoseHoldSec = 0;
    }
    this.powerPoseHoldSec += dt;
    const requiredHoldSec =
      slot === 5 ? 1.15 : slot === 1 ? 1.0 : slot === 2 ? 0.9 : 0.7;
    if (this.powerPoseHoldSec < requiredHoldSec || this.lastPowerSelection === slot) return null;

    this.lastPowerSelection = slot;
    return slot;
  }

  private handleMissingHand(dt: number, confidence: number, allowQuickDraw: boolean): HandGestureOutput {
    this.updatePowerSelection(dt, 0);
    this.missingFrames += 1;
    this.missingDuration += dt;
    let predicted = false;
    if (this.missingFrames <= MAX_MOMENTUM_FRAMES && Math.hypot(this.velX, this.velY) > 0.35) {
      predicted = true;
      this.lastAimX = Math.max(0, Math.min(1, this.lastAimX + this.velX * dt));
      this.lastAimY = Math.max(0, Math.min(1, this.lastAimY + this.velY * dt));
      this.velX *= 0.82;
      this.velY *= 0.82;
    }
    const withinGrace = this.lastShadowLandmarks !== null && this.missingDuration <= PRESENCE_GRACE_SEC;
    if (!withinGrace) {
      this.trig.thumbInitialized = false;
      this.trig.triggerArmed = false;
      this.trig.fireDebounceCount = 0;
    }
    if (this.missingDuration >= QUICK_DRAW_ABSENT_SEC) this.quickDrawPrimed = true;
    if (this.eraserHoldTimer > 0) this.eraserHoldTimer = Math.max(0, this.eraserHoldTimer - dt * 1.5);
    this.fistHoldTimer = 0;

    return buildMissingHandOutput({
      withinGrace, predicted, lastAimX: this.lastAimX, lastAimY: this.lastAimY,
      lastHandedness: this.lastHandedness, confidence, smoothedThumbRatio: this.trig.smoothedThumbRatio,
      triggerArmed: this.trig.triggerArmed, eraserHoldTimer: this.eraserHoldTimer,
      eraserCooldownTimer: this.eraserCooldownTimer, quickDrawPrimed: this.quickDrawPrimed,
      missingDuration: this.missingDuration,
      shouldAutoPause: this.hasSeenHand && !allowQuickDraw && this.missingDuration >= AUTO_PAUSE_MISSING_SEC,
      lastShadowLandmarks: this.lastShadowLandmarks,
    });
  }

  private updateEraserState(dt: number, openPalm: boolean): boolean {
    if (openPalm && this.eraserCooldownTimer <= 0) {
      this.eraserHoldTimer += dt;
      if (this.eraserHoldTimer >= ERASER_MAX_HOLD_SEC) {
        this.eraserHoldTimer = ERASER_MAX_HOLD_SEC;
        this.eraserCooldownTimer = ERASER_COOLDOWN_SEC;
        return false;
      }
      return true;
    }
    if (this.eraserCooldownTimer <= 0) {
      this.eraserHoldTimer = this.eraserHoldTimer > 0 ? Math.max(0, this.eraserHoldTimer - dt * 0.9) : 0;
    }
    return false;
  }

  private updateReloadState(dt: number, wrist: Landmark3D, closedFist: boolean, aspectRatio: number): boolean {
    if (closedFist) {
      this.fistMemoryTimer = 0.35;
      this.fistHoldTimer += dt;
    } else {
      this.fistHoldTimer = Math.max(0, this.fistHoldTimer - dt * 2.5);
    }

    let justReloaded = false;
    if (this.lastWrist && this.reloadCooldownTimer <= 0) {
      const wristSpeed = dist2D(wrist, this.lastWrist, aspectRatio) / dt / Math.max(this.smoothedPalm2D, 0.02);
      const shakeDetected = (closedFist || this.fistMemoryTimer > 0) && wristSpeed > SHAKE_RELOAD_VELOCITY;
      const steadyFist = closedFist && this.fistHoldTimer >= FIST_HOLD_RELOAD_SEC;
      if (shakeDetected || steadyFist) {
        justReloaded = true;
        this.reloadCooldownTimer = 0.85;
        this.fistHoldTimer = 0;
        this.fistMemoryTimer = 0;
      }
    }
    this.lastWrist = { x: wrist.x, y: wrist.y, z: wrist.z };
    return justReloaded;
  }
}
