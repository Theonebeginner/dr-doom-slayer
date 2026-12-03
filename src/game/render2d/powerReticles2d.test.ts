import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER_POWERS } from '../rules/config';
import type { AimPoint, PlayerPowerId } from '../types';
import { drawHeroPowerReticle } from './powerReticles2d';
import { drawPowerCrosshair } from './crosshair2d';

interface MockCallLog {
  ops: string[];
  arcCount: number;
  lineToCount: number;
  strokeCount: number;
  fillCount: number;
}

function makeMockCtx() {
  const log: MockCallLog = {
    ops: [],
    arcCount: 0,
    lineToCount: 0,
    strokeCount: 0,
    fillCount: 0,
  };
  const noop = () => undefined;
  const q = (v: number) => Math.round(v * 10);
  const ctx = {
    save: () => log.ops.push('save'),
    restore: () => log.ops.push('restore'),
    translate: (x: number, y: number) => log.ops.push(`tr(${q(x)},${q(y)})`),
    rotate: (a: number) => log.ops.push(`rot(${q(a)})`),
    scale: (x: number, y: number) => log.ops.push(`sc(${q(x)},${q(y)})`),
    beginPath: () => log.ops.push('bp'),
    closePath: () => log.ops.push('cp'),
    moveTo: (x: number, y: number) => log.ops.push(`m(${q(x)},${q(y)})`),
    lineTo: (x: number, y: number) => {
      log.lineToCount++;
      log.ops.push(`l(${q(x)},${q(y)})`);
    },
    arc: (x: number, y: number, r: number, a0: number, a1: number) => {
      log.arcCount++;
      log.ops.push(`a(${q(x)},${q(y)},${q(r)},${q(a0)},${q(a1)})`);
    },
    fillRect: noop,
    strokeRect: noop,
    stroke: () => {
      log.strokeCount++;
      log.ops.push('stroke');
    },
    fill: () => {
      log.fillCount++;
      log.ops.push('fill');
    },
    createRadialGradient: () => ({ addColorStop: noop }),
    createLinearGradient: () => ({ addColorStop: noop }),
    fillStyle: '#fff',
    strokeStyle: '#fff',
    lineWidth: 1,
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: 'transparent',
    lineCap: 'round',
    lineJoin: 'round',
    setLineDash: noop,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, log };
}

test('all 5 hero powers render unique crosshair geometry cleanly', () => {
  const powers: PlayerPowerId[] = ['thor_odin', 'tony_stark', 'captain_marvel', 'thanos', 'sovereign_all'];
  const signatures = new Set<string>();

  for (const powerId of powers) {
    const { ctx, log } = makeMockCtx();
    drawHeroPowerReticle(ctx, powerId, 400, 300, 28, '#38bdf8', '#facc15', powerId === 'sovereign_all', 1.25, 0.25);

    assert.ok(log.strokeCount >= 2, `${powerId} crosshair should stroke geometry`);
    assert.ok(log.arcCount + log.lineToCount >= 8, `${powerId} crosshair should draw detailed shapes`);
    signatures.add(log.ops.join('|'));
  }

  assert.equal(signatures.size, 5, 'Each hero power must produce its own distinct crosshair draw geometry');
});

test('drawPowerCrosshair handles aim trail and warning states cleanly across all 5 powers', () => {
  const aim: AimPoint = {
    x: 0.5,
    y: 0.5,
    detected: true,
    predicted: false,
    recoil: 0.2,
    trail: [
      { x: 0.45, y: 0.48 },
      { x: 0.48, y: 0.49 },
    ],
    shadowLandmarks: null,
  };

  for (const round of [1, 2, 3, 4, 5]) {
    const power = PLAYER_POWERS[round];
    const { ctx, log } = makeMockCtx();
    drawPowerCrosshair(
      ctx,
      0,
      0,
      1280,
      720,
      aim,
      power,
      power.primaryColor,
      power.secondaryColor,
      power.trailColor,
      power.id === 'sovereign_all',
      2.5,
      false,
      0.4
    );
    assert.ok(log.strokeCount + log.fillCount >= 4, `${power.id} full crosshair pass should stroke/fill aim ring and reticle`);
    assert.ok(log.arcCount + log.lineToCount >= 10, `${power.id} full crosshair pass should draw multi-segment reticle geometry`);
  }
});
