import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  computePalmLength,
  mapWristComfortBox,
  selectPrimaryHands,
  SingleHandGestureTracker,
  type DetectedHandFrame,
  type Landmark3D,
} from './gestureEngine';
import { mapWebcamErrorMessage, selectWasmModuleModes } from './mediapipeLoader';
import { OneEuroFilter } from './oneEuroFilter';

/**
 * Helper to synthesize a valid 21-landmark hand pose in normalized webcam space.
 * Palm length = dist(Wrist #0, Middle MCP #9) = 0.20.
 */
function makeHandPose(opts: {
  wristX?: number;
  wristY?: number;
  pose: 'gun_cocked' | 'gun_fired' | 'fist' | 'open_palm';
  scale?: number;
}): Landmark3D[] {
  const wx = opts.wristX ?? 0.5;
  const wy = opts.wristY ?? 0.65;
  const s = opts.scale ?? 0.2; // palm length

  // Initialize 21 points around wrist
  const lm: Landmark3D[] = Array.from({ length: 21 }, () => ({ x: wx, y: wy, z: 0 }));

  // Wrist #0
  lm[0] = { x: wx, y: wy };
  // Middle MCP #9 directly above wrist by palmLen `s`
  lm[9] = { x: wx, y: wy - s };
  // Index MCP #5, Ring MCP #13, Pinky MCP #17
  lm[5] = { x: wx - s * 0.25, y: wy - s * 0.95 };
  lm[13] = { x: wx + s * 0.22, y: wy - s * 0.92 };
  lm[17] = { x: wx + s * 0.42, y: wy - s * 0.8 };

  // Thumb CMC #1, MCP #2, IP #3
  lm[1] = { x: wx - s * 0.2, y: wy - s * 0.25 };
  lm[2] = { x: wx - s * 0.35, y: wy - s * 0.55 };
  lm[3] = { x: wx - s * 0.4, y: wy - s * 0.85 };

  // Index PIP #6, DIP #7, Tip #8
  lm[6] = { x: wx - s * 0.25, y: wy - s * 1.35 };
  lm[7] = { x: wx - s * 0.25, y: wy - s * 1.65 };
  lm[8] = { x: wx - s * 0.25, y: wy - s * 1.95 };

  // Middle PIP #10, DIP #11, Tip #12
  lm[10] = { x: wx, y: wy - s * 1.35 };
  lm[11] = { x: wx, y: wy - s * 1.65 };
  lm[12] = { x: wx, y: wy - s * 1.95 };

  // Ring PIP #14, DIP #15, Tip #16
  lm[14] = { x: wx + s * 0.22, y: wy - s * 1.25 };
  lm[15] = { x: wx + s * 0.22, y: wy - s * 1.5 };
  lm[16] = { x: wx + s * 0.22, y: wy - s * 1.78 };

  // Pinky PIP #18, DIP #19, Tip #20
  lm[18] = { x: wx + s * 0.42, y: wy - s * 1.1 };
  lm[19] = { x: wx + s * 0.42, y: wy - s * 1.3 };
  lm[20] = { x: wx + s * 0.42, y: wy - s * 1.52 };

  if (opts.pose === 'gun_cocked') {
    // Index extended, ring & pinky curled near palm, thumb raised (> 0.55 palmLen from #6)
    lm[16] = { x: wx + s * 0.18, y: wy - s * 0.6 };
    lm[20] = { x: wx + s * 0.32, y: wy - s * 0.52 };
    lm[4] = { x: wx - s * 0.62, y: wy - s * 1.9 }; // dist to #6 > 0.65 * s
  } else if (opts.pose === 'gun_fired') {
    // Thumb dropped close to Index PIP #6 (< 0.38 palmLen)
    lm[16] = { x: wx + s * 0.18, y: wy - s * 0.6 };
    lm[20] = { x: wx + s * 0.32, y: wy - s * 0.52 };
    lm[4] = { x: lm[6].x - s * 0.12, y: lm[6].y - s * 0.1 }; // dist ~ 0.15 * s < 0.38
  } else if (opts.pose === 'fist') {
    // All 4 fingertips curled near palm
    lm[8] = { x: wx - s * 0.18, y: wy - s * 0.65 };
    lm[12] = { x: wx, y: wy - s * 0.65 };
    lm[16] = { x: wx + s * 0.18, y: wy - s * 0.6 };
    lm[20] = { x: wx + s * 0.32, y: wy - s * 0.52 };
    lm[4] = { x: wx - s * 0.1, y: wy - s * 0.72 };
  } else if (opts.pose === 'open_palm') {
    // All 5 fingers extended & thumb spread wide
    lm[4] = { x: wx - s * 0.95, y: wy - s * 1.05 };
  }

  return lm;
}

test('OneEuroFilter dampens slow micro-jitter while tracking fast flicks', () => {
  const f = new OneEuroFilter();
  // Slow jitter around 0.5
  const samples = [0.5, 0.512, 0.491, 0.508, 0.494, 0.505];
  let maxDeviation = 0;
  samples.forEach((v, idx) => {
    const out = f.filter(v, idx * 0.033);
    maxDeviation = Math.max(maxDeviation, Math.abs(out - 0.5));
  });
  assert.ok(maxDeviation < 0.01, `Expected dampened jitter < 0.01, got ${maxDeviation}`);

  // Fast snap jump to 0.92
  const fast1 = f.filter(0.92, 6 * 0.033);
  const fast2 = f.filter(0.92, 7 * 0.033);
  assert.ok(fast2 > 0.72, `Expected responsive snap toward 0.92, got ${fast2} (step1=${fast1})`);
});

test('mapWristComfortBox maps central 40% box to 0..1 screen coordinates', () => {
  const center = mapWristComfortBox(0.5, 0.5, 1.0, true);
  assert.equal(center.x, 0.5);
  assert.equal(center.y, 0.5);

  // Raw x=0.3 (mirrored 0.7) is right edge of 40% box -> 1.0
  const rightEdge = mapWristComfortBox(0.3, 0.7, 1.0, true);
  assert.ok(Math.abs(rightEdge.x - 1.0) < 1e-6);
  assert.ok(Math.abs(rightEdge.y - 1.0) < 1e-6);
});

test('Thumb-drop trigger fires below 0.38 and enforces hysteresis lock until > 0.55', () => {
  const tracker = new SingleHandGestureTracker();
  const cocked: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_cocked' }),
    handedness: 'Right',
    confidence: 0.95,
  };
  const fired: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_fired' }),
    handedness: 'Right',
    confidence: 0.95,
  };

  assert.ok(Math.abs(computePalmLength(cocked.landmarks) - 0.2) < 1e-6);

  const r1 = tracker.update(cocked, 0.033);
  assert.equal(r1.justFired, false);
  assert.equal(r1.triggerArmed, true);

  // Drop thumb -> single shot fires
  const r2 = tracker.update(fired, 0.066);
  assert.equal(r2.justFired, true);
  assert.equal(r2.triggerArmed, false);

  // Hold thumb down -> MUST NOT misfire/auto-fire
  const r3 = tracker.update(fired, 0.1);
  assert.equal(r3.justFired, false);
  assert.equal(r3.triggerArmed, false);

  // Lift thumb back above 0.55 -> re-arms without firing
  const r4 = tracker.update(cocked, 0.133);
  assert.equal(r4.justFired, false);
  assert.equal(r4.triggerArmed, true);

  // Second drop fires cleanly
  const r5 = tracker.update(fired, 0.166);
  assert.equal(r5.justFired, true);
});

test('Fist shake velocity spike (> 1.8 palm-widths/sec) triggers reload', () => {
  const tracker = new SingleHandGestureTracker();
  const f1: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'fist', wristX: 0.45, wristY: 0.65 }),
    handedness: 'Right',
    confidence: 0.9,
  };
  // Move wrist by 0.04 in 0.033s -> speed = 1.21 / 0.20 = 6.06 palm-widths/sec (> 1.8)
  const f2: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'fist', wristX: 0.49, wristY: 0.65 }),
    handedness: 'Right',
    confidence: 0.9,
  };

  const out1 = tracker.update(f1, 0.033);
  assert.equal(out1.justReloaded, false);

  const out2 = tracker.update(f2, 0.066);
  assert.equal(out2.justReloaded, true);
});

test('Open palm activates Eraser Shield and enforces 1.5s max hold + cooldown', () => {
  const tracker = new SingleHandGestureTracker();
  const palm: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'open_palm' }),
    handedness: 'Right',
    confidence: 0.92,
  };

  let activeSeen = false;
  let cooldownHit = false;
  for (let i = 1; i <= 55; i++) {
    const out = tracker.update(palm, i * 0.033);
    if (out.eraserActive) activeSeen = true;
    if (out.eraserOnCooldown) cooldownHit = true;
  }
  assert.equal(activeSeen, true);
  assert.equal(cooldownHit, true);
});

test('Quick-Draw triggers after 1.5s hand drop and gun-pose re-entry; auto-pause after 2.5s when disallowed', () => {
  const tracker = new SingleHandGestureTracker();
  const gun: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_cocked' }),
    handedness: 'Right',
    confidence: 0.9,
  };

  tracker.update(gun, 0.0);
  // Drop hand for 1.6s with quick-draw allowed
  let t = 0.05;
  let last = tracker.update(null, t, { allowQuickDraw: true });
  while (t < 1.65) {
    t += 0.05;
    last = tracker.update(null, t, { allowQuickDraw: true });
  }
  assert.equal(last.quickDrawPrimed, true);
  assert.equal(last.shouldAutoPause, false);

  // Snap back in gun pose -> Quick-Draw fires!
  const snap = tracker.update(gun, t + 0.05, { allowQuickDraw: true });
  assert.equal(snap.justQuickDrew, true);

  // Drop hand for 2.6s in normal play -> shouldAutoPause activates
  let t2 = t + 0.1;
  let missing = tracker.update(null, t2, { allowQuickDraw: false });
  while (missing.missingDuration < 2.6) {
    t2 += 0.05;
    missing = tracker.update(null, t2, { allowQuickDraw: false });
  }
  assert.equal(missing.shouldAutoPause, true);
});

test('selectPrimaryHands locks onto largest/closest hand to reject bystanders', () => {
  const closeHand: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_cocked', scale: 0.25 }),
    handedness: 'Right',
    confidence: 0.95,
  };
  const farBystander: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'open_palm', scale: 0.09, wristX: 0.85 }),
    handedness: 'Left',
    confidence: 0.85,
  };
  const chosen = selectPrimaryHands([farBystander, closeHand], 1);
  assert.equal(chosen.length, 1);
  assert.equal(chosen[0], closeHand);
});

test('Long-distance 3D worldLandmarks trigger shot reliably and expand comfort-box reach', () => {
  const tracker = new SingleHandGestureTracker();
  // Distant hand appears tiny in 2D (palm ~ 0.055), while worldLandmarks hold true metric 0.09m palm
  const farCocked: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_cocked', scale: 0.055, wristX: 0.5 }),
    worldLandmarks: makeHandPose({ pose: 'gun_cocked', scale: 0.09, wristX: 0, wristY: 0 }),
    aspectRatio: 16 / 9,
    handedness: 'Right',
    confidence: 0.85,
  };
  const farFired: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_fired', scale: 0.055, wristX: 0.5 }),
    worldLandmarks: makeHandPose({ pose: 'gun_fired', scale: 0.09, wristX: 0, wristY: 0 }),
    aspectRatio: 16 / 9,
    handedness: 'Right',
    confidence: 0.85,
  };

  const armed = tracker.update(farCocked, 0.033);
  assert.equal(armed.justFired, false);
  assert.equal(armed.triggerArmed, true);

  const shot = tracker.update(farFired, 0.066);
  assert.equal(shot.justFired, true);

  // Verify mapWristComfortBox boosts reach when apparentPalm2D is far (0.06 vs normal 0.16)
  const nearReach = mapWristComfortBox(0.42, 0.5, 1.0, true, 0.16);
  const farReach = mapWristComfortBox(0.42, 0.5, 1.0, true, 0.06);
  assert.ok(farReach.x > nearReach.x + 0.05, `Expected distance boost: far=${farReach.x}, near=${nearReach.x}`);
});

test('Anti-flicker grace window holds visual presence across brief 3-frame dropouts without flashing', () => {
  const tracker = new SingleHandGestureTracker();
  const gun: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_cocked' }),
    handedness: 'Right',
    confidence: 0.9,
  };

  const initial = tracker.update(gun, 0.033);
  assert.equal(initial.detected, true);
  assert.ok(initial.shadowLandmarks !== null);

  // 3 dropped frames (~0.10s < 0.19s PRESENCE_GRACE_SEC) stay detected & keep shadow landmarks
  const drop1 = tracker.update(null, 0.066);
  const drop2 = tracker.update(null, 0.1);
  const drop3 = tracker.update(null, 0.133);
  assert.equal(drop1.detected, true);
  assert.equal(drop2.detected, true);
  assert.equal(drop3.detected, true);
  assert.ok(drop3.shadowLandmarks !== null);

  // After > 0.20s missing, presence releases cleanly
  let gone = drop3;
  for (let i = 5; i <= 10; i++) {
    gone = tracker.update(null, i * 0.033);
  }
  assert.equal(gone.detected, false);
  assert.equal(gone.shadowLandmarks, null);
});

test('Reload triggers reliably via steady fist hold (0.55s) and blurred-finger fist-memory shake', () => {
  // 1) Steady fist hold fallback (works even if camera blurs shakes or player sits far away)
  const holdTracker = new SingleHandGestureTracker();
  const fistFrame: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'fist', wristX: 0.5, wristY: 0.65 }),
    handedness: 'Right',
    confidence: 0.88,
  };
  let reloadedByHold = false;
  for (let i = 1; i <= 22; i++) {
    const out = holdTracker.update(fistFrame, i * 0.033);
    if (out.justReloaded) reloadedByHold = true;
  }
  assert.equal(reloadedByHold, true, 'Expected steady fist hold >= 0.55s to reload');

  // 2) Fist-memory shake: player closes fist then fast-shakes even if blur momentarily uncurls fingers on peak frame
  const blurTracker = new SingleHandGestureTracker();
  blurTracker.update(
    { landmarks: makeHandPose({ pose: 'fist', wristX: 0.45, wristY: 0.65 }), handedness: 'Right', confidence: 0.9 },
    0.033
  );
  const blurShakeOut = blurTracker.update(
    { landmarks: makeHandPose({ pose: 'gun_cocked', wristX: 0.50, wristY: 0.65 }), handedness: 'Right', confidence: 0.85 },
    0.066
  );
  assert.equal(blurShakeOut.justReloaded, true, 'Expected fist-memory grace to catch blurred shake reload');
});

test('resetPresenceTimers prevents infinite auto-pause loop when clicking Resume with mouse', () => {
  const tracker = new SingleHandGestureTracker();
  const gun: DetectedHandFrame = {
    landmarks: makeHandPose({ pose: 'gun_cocked' }),
    handedness: 'Right',
    confidence: 0.9,
  };

  // Player shows hand, then drops it for > 2.5s -> triggers auto-pause
  tracker.update(gun, 0.0);
  let t = 0.05;
  let out = tracker.update(null, t, { allowQuickDraw: false });
  while (out.missingDuration < 2.6) {
    t += 0.05;
    out = tracker.update(null, t, { allowQuickDraw: false });
  }
  assert.equal(out.shouldAutoPause, true);

  // Player clicks Resume (hand is still on mouse, not in front of camera)
  tracker.resetPresenceTimers();
  for (let i = 0; i < 60; i++) {
    t += 0.05;
    out = tracker.update(null, t, { allowQuickDraw: false });
    assert.equal(out.shouldAutoPause, false, 'Must NOT re-pause before hand enters camera again');
  }

  // Once hand returns and later leaves again for > 2.5s, auto-pause works normally
  t += 0.05;
  out = tracker.update(gun, t, { allowQuickDraw: false });
  assert.equal(out.shouldAutoPause, false);
  while (out.missingDuration < 2.6) {
    t += 0.05;
    out = tracker.update(null, t, { allowQuickDraw: false });
  }
  assert.equal(out.shouldAutoPause, true);
});

test('Recognizes slightest finger movement immediately with zero deadzone', () => {
  const tracker = new SingleHandGestureTracker();
  const poseA = makeHandPose({ pose: 'gun_cocked', wristX: 0.5, wristY: 0.88 });
  const out1 = tracker.update(
    { landmarks: poseA, handedness: 'Right', confidence: 0.9 },
    0.033
  );

  // Move hand by just 0.002 normalized units (~2-3px in webcam frame)
  const poseB = makeHandPose({ pose: 'gun_cocked', wristX: 0.502, wristY: 0.878 });
  const out2 = tracker.update(
    { landmarks: poseB, handedness: 'Right', confidence: 0.9 },
    0.066
  );

  assert.notEqual(out2.aimX, out1.aimX, 'Slightest horizontal movement must register immediately');
  assert.notEqual(out2.aimY, out1.aimY, 'Slightest vertical movement must register immediately');
});

test('Relative thumb-drop fires reliably and stabilizes aim against trigger-pull jerk', () => {
  const tracker = new SingleHandGestureTracker();
  const cockedLm = makeHandPose({ pose: 'gun_cocked', wristX: 0.5, wristY: 0.65 });
  // Settle aim for 2 frames while thumb is cocked (~0.75+)
  tracker.update({ landmarks: cockedLm, handedness: 'Right', confidence: 0.9 }, 0.033);
  const settled = tracker.update({ landmarks: cockedLm, handedness: 'Right', confidence: 0.9 }, 0.066);

  // Drop thumb moderately (ratio ~0.55 — above 0.50 threshold, but >= 0.14 drop from peak & < 0.62)
  // AND simulate a slight accidental fingertip jerk during trigger pull
  const subtleDropLm = makeHandPose({ pose: 'gun_cocked', wristX: 0.5, wristY: 0.65 });
  const s = 0.2;
  subtleDropLm[4] = { x: subtleDropLm[6].x - s * 0.52, y: subtleDropLm[6].y - s * 0.1 };
  subtleDropLm[8] = { x: subtleDropLm[8].x + 0.03, y: subtleDropLm[8].y + 0.03 };

  const fired = tracker.update(
    { landmarks: subtleDropLm, handedness: 'Right', confidence: 0.9 },
    0.099
  );
  assert.equal(fired.justFired, true, 'Moderate relative thumb drop should fire reliably');
  // Stabilized aim stays closer to settled pre-drop aim than raw jerked tip
  const jerkShift = Math.hypot(fired.aimX - settled.aimX, fired.aimY - settled.aimY);
  assert.ok(jerkShift < 0.08, `Expected stabilized aim close to pre-drop target, got shift=${jerkShift}`);
});

test('mapWebcamErrorMessage separates camera errors from model load errors', () => {
  const notFound = new DOMException('', 'NotFoundError');
  const camNotFound = mapWebcamErrorMessage(notFound, 'camera');
  assert.equal(camNotFound.status, 'error');
  assert.match(camNotFound.message, /No accessible webcam found/i);

  const modelNotFound = mapWebcamErrorMessage(notFound, 'model');
  assert.equal(modelNotFound.status, 'error');
  assert.match(modelNotFound.message, /hand-tracking model failed to load/i);

  const denied = new DOMException('', 'NotAllowedError');
  assert.equal(mapWebcamErrorMessage(denied, 'camera').status, 'denied');
});

test('MediaPipe worker uses ES module WASM loader first and bundles offline hand_landmarker.task', () => {
  assert.deepEqual(selectWasmModuleModes(true), [true, false]);
  assert.deepEqual(selectWasmModuleModes(false), [false]);

  const taskPath = path.resolve(process.cwd(), 'public/mediapipe/hand_landmarker.task');
  assert.ok(fs.statSync(taskPath).size > 5_000_000, 'Bundled offline hand_landmarker.task must exist');

  const moduleWasmPath = path.resolve(
    process.cwd(),
    'node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js'
  );
  const wasmJs = fs.readFileSync(moduleWasmPath, 'utf8');
  assert.ok(wasmJs.includes('globalThis.ModuleFactory'), 'ES module WASM loader must export globalThis.ModuleFactory');
});

test('Anti-misfire guards block accidental shots on entry, jitter while low, and non-gun poses', () => {
  // 1) Entering camera frame with thumb already tucked (< 0.56) must NOT fire immediately
  const entryTracker = new SingleHandGestureTracker();
  const tuckedEntry = makeHandPose({ pose: 'gun_fired' });
  for (let i = 1; i <= 5; i++) {
    const out = entryTracker.update(
      { landmarks: tuckedEntry, handedness: 'Right', confidence: 0.9 },
      i * 0.033,
      { debounceFrames: 1 }
    );
    assert.equal(out.justFired, false, `Must not autofire on tucked entry frame ${i}`);
  }

  // 2) After firing cleanly once, thumb jittering while still below rearm (0.56) must NOT re-fire
  const jitterTracker = new SingleHandGestureTracker();
  const cocked = makeHandPose({ pose: 'gun_cocked' });
  const firedDeep = makeHandPose({ pose: 'gun_fired' });
  const jitterSlightlyHigher = makeHandPose({ pose: 'gun_fired' });
  // Raise thumb slightly (+0.15 palmLen) without reaching 0.56 rearm threshold
  jitterSlightlyHigher[4] = { x: jitterSlightlyHigher[6].x - 0.2 * 0.34, y: jitterSlightlyHigher[6].y - 0.2 * 0.1 };

  assert.equal(jitterTracker.update({ landmarks: cocked, handedness: 'Right', confidence: 0.9 }, 0.033).justFired, false);
  assert.equal(jitterTracker.update({ landmarks: firedDeep, handedness: 'Right', confidence: 0.9 }, 0.066).justFired, true);
  assert.equal(jitterTracker.update({ landmarks: jitterSlightlyHigher, handedness: 'Right', confidence: 0.9 }, 0.18).justFired, false);
  assert.equal(jitterTracker.update({ landmarks: firedDeep, handedness: 'Right', confidence: 0.9 }, 0.30).justFired, false);

  // 3) Holding 3 or 4 fingers up (non-gun pose) with thumb tucked must NOT misfire
  const multiFinger = makeHandPose({ pose: 'open_palm' });
  // Keep index+middle+ring+pinky extended while bringing thumb right next to index PIP
  multiFinger[4] = { x: multiFinger[6].x - 0.02, y: multiFinger[6].y - 0.02 };
  assert.equal(jitterTracker.update({ landmarks: cocked, handedness: 'Right', confidence: 0.9 }, 0.45).triggerArmed, true);
  const nonGunOut = jitterTracker.update({ landmarks: multiFinger, handedness: 'Right', confidence: 0.9 }, 0.48);
  assert.equal(nonGunOut.justFired, false, '4-finger pose must never fire');
});

test('Natural cocked thumb (~0.44-0.46) arms, re-arms, and fires repeatedly without getting locked out', () => {
  const tracker = new SingleHandGestureTracker();
  const s = 0.2;

  // Comfortable cocked pose (~0.45 ratio, matching real webcam telemetry in Calibration)
  const naturalCocked = makeHandPose({ pose: 'gun_cocked' });
  naturalCocked[4] = { x: naturalCocked[6].x - s * 0.44, y: naturalCocked[6].y - s * 0.08 };

  // Moderate drop onto side of index (~0.32 ratio)
  const naturalDropped = makeHandPose({ pose: 'gun_fired' });
  naturalDropped[4] = { x: naturalDropped[6].x - s * 0.30, y: naturalDropped[6].y - s * 0.08 };

  // Hold steady cocked for > 1.2s so peakThumbRatio decays to resting height
  let t = 0.033;
  let last = tracker.update({ landmarks: naturalCocked, handedness: 'Right', confidence: 0.92 }, t);
  assert.equal(last.triggerArmed, true, 'Comfortable cocked pose (~0.45) must initialize armed');
  for (let i = 0; i < 40; i++) {
    t += 0.033;
    last = tracker.update({ landmarks: naturalCocked, handedness: 'Right', confidence: 0.92 }, t);
    assert.equal(last.justFired, false);
  }
  assert.equal(last.triggerArmed, true);

  // Fire 4 consecutive shots by dropping to ~0.32 and lifting back to ~0.45
  for (let shot = 1; shot <= 4; shot++) {
    t += 0.033;
    const dropOut = tracker.update({ landmarks: naturalDropped, handedness: 'Right', confidence: 0.92 }, t);
    assert.equal(dropOut.justFired, true, `Shot ${shot} should fire on thumb drop`);
    assert.equal(dropOut.triggerArmed, false);

    // Hold dropped for a few frames -> must not double fire
    t += 0.033;
    assert.equal(tracker.update({ landmarks: naturalDropped, handedness: 'Right', confidence: 0.92 }, t).justFired, false);

    // Lift back to comfortable ~0.45 -> must re-arm reliably
    let rearmOut = dropOut;
    for (let k = 0; k < 4; k++) {
      t += 0.033;
      rearmOut = tracker.update({ landmarks: naturalCocked, handedness: 'Right', confidence: 0.92 }, t);
    }
    assert.equal(rearmOut.triggerArmed, true, `Shot ${shot} should re-arm at natural ~0.45 thumb height`);
    t += 0.1; // clear 90ms fire cooldown
  }
});

test('Relaxed ring/pinky curl, hammer-cocked thumb, and 1-frame grace dropout still fire cleanly', () => {
  const tracker = new SingleHandGestureTracker();
  const s = 0.2;

  // Cocked back slightly toward index MCP (#5) while ring & pinky are loosely curled (tip ~ mcp + 0.36s)
  const looseCocked = makeHandPose({ pose: 'gun_cocked' });
  looseCocked[4] = { x: looseCocked[5].x - s * 0.36, y: looseCocked[5].y + s * 0.04 };
  looseCocked[16] = { x: 0.5 + s * 0.22, y: 0.65 - s * 1.24 }; // near PIP, NOT extended
  looseCocked[20] = { x: 0.5 + s * 0.42, y: 0.65 - s * 1.09 }; // near PIP, NOT extended

  const looseDrop = makeHandPose({ pose: 'gun_fired' });
  looseDrop[4] = { x: looseDrop[5].x - s * 0.14, y: looseDrop[5].y };
  looseDrop[16] = looseCocked[16];
  looseDrop[20] = looseCocked[20];

  const c1 = tracker.update({ landmarks: looseCocked, handedness: 'Right', confidence: 0.9 }, 0.033, { debounceFrames: 2 });
  assert.equal(c1.triggerArmed, true);

  // Frame 1 of 2-frame debounce, followed by a 1-frame dropout, then Frame 2 -> must complete shot!
  const d1 = tracker.update({ landmarks: looseDrop, handedness: 'Right', confidence: 0.9 }, 0.066, { debounceFrames: 2 });
  assert.equal(d1.justFired, false);
  tracker.update(null, 0.099, { debounceFrames: 2 });
  const d2 = tracker.update({ landmarks: looseDrop, handedness: 'Right', confidence: 0.9 }, 0.132, { debounceFrames: 2 });
  assert.equal(d2.justFired, true, '2-frame debounce must survive 1-frame blink and loose ring/pinky curl');
});

test('Two-finger aiming, firing hold, and short shield blocks do not hijack active power slot', () => {
  const tracker = new SingleHandGestureTracker();
  const s = 0.2;

  // 2-finger gun (index + middle extended, thumb cocked UP) held for 1.5s -> no accidental Power 2 switch
  const twoFingerGun = makeHandPose({ pose: 'gun_cocked' });
  twoFingerGun[12] = { x: 0.5, y: 0.65 - s * 1.95 };
  let t = 0.033;
  for (let i = 0; i < 45; i++) {
    t += 0.033;
    const out = tracker.update({ landmarks: twoFingerGun, handedness: 'Right', confidence: 0.9 }, t);
    assert.equal(out.justSelectedPower, null, '2-finger gun with cocked thumb must not switch power');
  }

  // Short open-palm shield block (0.7s) -> no accidental Power 5 switch
  const palm = makeHandPose({ pose: 'open_palm' });
  for (let i = 0; i < 21; i++) {
    t += 0.033;
    const out = tracker.update({ landmarks: palm, handedness: 'Right', confidence: 0.9 }, t);
    assert.equal(out.justSelectedPower, null, 'Short shield block must not hijack to Power 5');
  }

  // Firing and holding thumb down for 0.65s -> no accidental Power 1 switch
  const cocked = makeHandPose({ pose: 'gun_cocked' });
  const fired = makeHandPose({ pose: 'gun_fired' });
  t += 0.033;
  tracker.update({ landmarks: cocked, handedness: 'Right', confidence: 0.9 }, t);
  t += 0.033;
  assert.equal(tracker.update({ landmarks: fired, handedness: 'Right', confidence: 0.9 }, t).justFired, true);
  for (let i = 0; i < 20; i++) {
    t += 0.033;
    const out = tracker.update({ landmarks: fired, handedness: 'Right', confidence: 0.9 }, t);
    assert.equal(out.justSelectedPower, null, 'Holding thumb down right after firing must not switch to Power 1');
  }
});




