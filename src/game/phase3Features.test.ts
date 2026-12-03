import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeUnlocks, DEFAULT_PROGRESS, DIFFICULTIES } from '../types/settings';
import {
  SingleHandGestureTracker,
  type DetectedHandFrame,
  type Landmark3D,
} from '../vision/gestureEngine';
import { EffectsController } from './effects';
import { HudEmitter } from './hud';
import { ParticlePool } from './particles';
import type { HudSnapshot } from './types';
import {
  createInitialSimulation,
  getRoundConfig,
  MAX_ROUNDS,
  resolveShot,
  spawnRoundEncounter,
  stepSimulation,
} from './rules';
import { VFX_SPRITE_FILES } from './vfxTextures';

function makePose(pose: 'cocked' | 'fired' | 'fist' | 'palm'): Landmark3D[] {
  const wx = 0.5;
  const wy = 0.65;
  const s = 0.2;
  const lm: Landmark3D[] = Array.from({ length: 21 }, () => ({ x: wx, y: wy, z: 0 }));
  lm[0] = { x: wx, y: wy };
  lm[9] = { x: wx, y: wy - s };
  lm[5] = { x: wx - s * 0.25, y: wy - s * 0.95 };
  lm[13] = { x: wx + s * 0.22, y: wy - s * 0.92 };
  lm[17] = { x: wx + s * 0.42, y: wy - s * 0.8 };
  lm[1] = { x: wx - s * 0.2, y: wy - s * 0.25 };
  lm[2] = { x: wx - s * 0.35, y: wy - s * 0.55 };
  lm[3] = { x: wx - s * 0.4, y: wy - s * 0.85 };
  lm[6] = { x: wx - s * 0.25, y: wy - s * 1.35 };
  lm[7] = { x: wx - s * 0.25, y: wy - s * 1.65 };
  lm[8] = { x: wx - s * 0.25, y: wy - s * 1.95 };
  lm[10] = { x: wx, y: wy - s * 1.35 };
  lm[11] = { x: wx, y: wy - s * 1.65 };
  lm[12] = { x: wx, y: wy - s * 1.95 };
  lm[14] = { x: wx + s * 0.22, y: wy - s * 1.25 };
  lm[15] = { x: wx + s * 0.22, y: wy - s * 1.5 };
  lm[16] = { x: wx + s * 0.22, y: wy - s * 1.78 };
  lm[18] = { x: wx + s * 0.42, y: wy - s * 1.1 };
  lm[19] = { x: wx + s * 0.42, y: wy - s * 1.3 };
  lm[20] = { x: wx + s * 0.42, y: wy - s * 1.52 };

  if (pose === 'cocked' || pose === 'fired') {
    lm[16] = { x: wx + s * 0.18, y: wy - s * 0.6 };
    lm[20] = { x: wx + s * 0.32, y: wy - s * 0.52 };
    lm[4] = pose === 'cocked'
      ? { x: wx - s * 0.62, y: wy - s * 1.9 }
      : { x: lm[6].x - s * 0.12, y: lm[6].y - s * 0.1 };
  } else if (pose === 'fist') {
    lm[8] = { x: wx - s * 0.18, y: wy - s * 0.65 };
    lm[12] = { x: wx, y: wy - s * 0.65 };
    lm[16] = { x: wx + s * 0.18, y: wy - s * 0.6 };
    lm[20] = { x: wx + s * 0.32, y: wy - s * 0.52 };
    lm[4] = { x: wx - s * 0.1, y: wy - s * 0.72 };
  } else {
    lm[4] = { x: wx - s * 0.95, y: wy - s * 1.05 };
  }
  return lm;
}

test('Difficulty settings scale maxAmmo, boss HP, and score multipliers', () => {
  const easy = createInitialSimulation('backbench', 'easy');
  const hard = createInitialSimulation('backbench', 'hard');

  assert.equal(easy.maxAmmo, DIFFICULTIES.easy.ammoMax);
  assert.equal(hard.maxAmmo, DIFFICULTIES.hard.ammoMax);
  assert.ok(easy.enemies[0].hp < hard.enemies[0].hp);

  const rEasy = resolveShot(easy, easy.enemies[0].x, easy.enemies[0].y);
  const rHard = resolveShot(hard, hard.enemies[0].x, hard.enemies[0].y);
  assert.ok(rHard.scoreDelta > rEasy.scoreDelta);
});

test('Endless Mode advances seamlessly past Round 5 and tracks Endless progress', () => {
  const sim = createInitialSimulation('endless', 'normal');
  sim.wave = MAX_ROUNDS;
  sim.enemies[0].hp = 1;
  resolveShot(sim, sim.enemies[0].x, sim.enemies[0].y);

  let advancedPastFive = false;
  for (let i = 0; i < 30; i++) {
    const ev = stepSimulation(sim, 0.04, {
      aimPoints: [{ x: 0.5, y: 0.5 }],
      eraserActive: false,
      eraserX: 0.5,
      eraserY: 0.5,
      handHolstered: false,
    });
    if (ev.roundAdvanced) {
      advancedPastFive = true;
      break;
    }
  }

  assert.equal(advancedPastFive, true);
  assert.equal(sim.pendingVictory, false);
  assert.equal(sim.wave, 6);
  assert.equal(getRoundConfig(6).bossType, 'hulk');
  assert.ok(sim.enemies[0].hp > getRoundConfig(1).bossHp);

  const { next } = computeUnlocks(DEFAULT_PROGRESS, {
    mode: 'endless',
    score: 9800,
    wave: 8,
    doomDefeated: false,
  });
  assert.equal(next.endlessBestWave, 8);
  assert.equal(next.endlessBestScore, 9800);
  assert.equal(next.highScore, 0);
  assert.equal(next.bestWave, 0);
  assert.equal(next.dualWieldUnlocked, false);
});

test('EffectsController respects hitstop toggle, shake toggle/intensity, and screen flash', () => {
  const fx = new EffectsController();
  fx.setJuiceConfig({ hitStopEnabled: false, screenShakeEnabled: false, screenShakeIntensity: 0.5 });
  fx.triggerHitStop(0.05);
  fx.addTrauma(0.6);
  assert.equal(fx.hitStopTimer, 0);
  assert.equal(fx.trauma, 0);
  assert.deepEqual(fx.getShakeOffset(), { x: 0, y: 0 });

  fx.setJuiceConfig({ hitStopEnabled: true, screenShakeEnabled: true, screenShakeIntensity: 1.5 });
  fx.triggerHitStop(0.04);
  fx.addTrauma(1.0);
  fx.triggerScreenFlash('#fef9c3', 0.3);
  assert.equal(fx.hitStopTimer, 0.04);
  assert.equal(fx.screenFlashAlpha, 0.3);
  fx.update(0.1);
  assert.ok(fx.screenFlashAlpha < 0.3);
});

test('ParticlePool handles hit-sparks gravity and rising smoke kinematics', () => {
  const pool = new ParticlePool();
  pool.spawnBurst(0.5, 0.5, 4, '#ef4444', 'smoke');
  pool.spawnBurst(0.5, 0.5, 4, '#facc15', 'hit-sparks');

  const smokeSlot = pool.slots[0];
  const sparkSlot = pool.slots[4];
  assert.equal(smokeSlot.kind, 'smoke');
  assert.equal(sparkSlot.kind, 'hit-sparks');
  const startSmokeVy = smokeSlot.vy;
  const startSparkVy = sparkSlot.vy;

  pool.update(0.1);
  assert.ok(smokeSlot.vy < startSmokeVy, 'Smoke should gain upward buoyancy');
  assert.ok(sparkSlot.vy > startSparkVy, 'Hit-sparks should accelerate downward with gravity');
});

test('SingleHandGestureTracker exposes formal GestureState and respects multi-frame debounce', () => {
  const tracker = new SingleHandGestureTracker();
  const frame = (pose: 'cocked' | 'fired' | 'fist' | 'palm'): DetectedHandFrame => ({
    landmarks: makePose(pose),
    handedness: 'Right',
    confidence: 0.94,
  });

  const s1 = tracker.update(frame('cocked'), 0.03, { debounceFrames: 3, poseDebounceFrames: 2 });
  assert.equal(s1.gestureState, 'ThumbUp');
  assert.equal(s1.justFired, false);

  // 3-frame trigger debounce requires 3 consecutive fired frames
  assert.equal(tracker.update(frame('fired'), 0.06, { debounceFrames: 3 }).justFired, false);
  assert.equal(tracker.update(frame('fired'), 0.09, { debounceFrames: 3 }).justFired, false);
  assert.equal(tracker.update(frame('fired'), 0.12, { debounceFrames: 3 }).justFired, true);

  // Transitioning pose to Palm debounces across 2 frames before committing state
  tracker.update(frame('palm'), 0.15, { poseDebounceFrames: 2 });
  const palmOut = tracker.update(frame('palm'), 0.18, { poseDebounceFrames: 2 });
  assert.equal(palmOut.gestureState, 'Palm');
  assert.equal(palmOut.eraserActive, true);
});

test('HudEmitter suppresses auto-pause countdown while resumeGraceTimer is active', async () => {
  const { DEFAULT_SETTINGS } = await import('../types/settings');
  const sim = createInitialSimulation('backbench', 'normal');
  let latest: HudSnapshot | null = null;
  const emitter = new HudEmitter((s) => {
    latest = s;
  });

  emitter.emit(true, {
    gameState: 'playing',
    sim,
    progress: DEFAULT_PROGRESS,
    settings: { ...DEFAULT_SETTINGS, inputMode: 'webcam' },
    usingWebcam: true,
    primaryAimDetected: false,
    activeHandSide: 'Right',
    autoPausedReason: null,
    runSummary: null,
    roundBannerTimer: 0,
    resumeGraceTimer: 1.4,
    webcamSnap: {
      status: 'ready',
      errorMessage: null,
      brightness: 0.5,
      confidence: 0,
      primaryHand: {
        detected: false,
        gestureState: 'None',
        predicted: false,
        aimX: 0.5,
        aimY: 0.5,
        rawIndexX: 0.5,
        rawIndexY: 0.5,
        handedness: 'Right',
        confidence: 0,
        justFired: false,
        thumbRatio: 1,
        triggerArmed: false,
        justReloaded: false,
        eraserActive: false,
        eraserEnergy: 1,
        eraserOnCooldown: false,
        justQuickDrew: false,
        quickDrawPrimed: false,
        missingDuration: 4.5,
        shouldAutoPause: false,
        shadowLandmarks: null,
      },
      secondaryHand: null,
      activeHandsCount: 0,
    },
    mouseEraserHeld: false,
    mouseEraserTimer: 0,
    mouseEraserCooldown: 0,
  });

  assert.equal(latest!.handMissingWarning, true);
  assert.equal(latest!.handMissingCountdownSec, null);
});

test('All downloaded CC0 VFX sprites exist cleanly in public/vfx', () => {
  const dir = path.resolve(process.cwd(), 'public/vfx');
  for (const filename of Object.values(VFX_SPRITE_FILES)) {
    const stat = fs.statSync(path.join(dir, filename));
    assert.ok(stat.isFile() && stat.size > 10000, `Expected non-empty VFX sprite: ${filename}`);
  }
});

test('All boss enemies actively traverse arena X and Y across simulation frames', () => {
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const sim = createInitialSimulation('backbench', 'normal');
    spawnRoundEncounter(sim, round, () => 0.5);
    const boss = sim.enemies[0];
    let minX = boss.x;
    let maxX = boss.x;
    let minY = boss.y;
    let maxY = boss.y;

    for (let i = 0; i < 40; i++) {
      stepSimulation(
        sim,
        0.04,
        { aimPoints: [{ x: 0.5, y: 0.5 }], eraserActive: true, eraserX: 0.5, eraserY: 0.5, handHolstered: false },
        () => 0.5
      );
      minX = Math.min(minX, boss.x);
      maxX = Math.max(maxX, boss.x);
      minY = Math.min(minY, boss.y);
      maxY = Math.max(maxY, boss.y);
    }

    assert.ok(maxX - minX > 0.14, `Round ${round} boss should move laterally (span=${maxX - minX})`);
    assert.ok(maxY - minY > 0.02, `Round ${round} boss should move vertically (span=${maxY - minY})`);
  }
});
