import test from 'node:test';
import assert from 'node:assert/strict';
import { computeUnlocks, DEFAULT_PROGRESS } from '../types/settings';
import {
  applyHeroShieldDeflection,
  createInitialSimulation,
  getPowerForRound,
  getRoundConfig,
  isPointInSmokeCloud,
  MAX_AMMO,
  MAX_ROUNDS,
  resolveShot,
  spawnEnemy,
  spawnLokiDuplicates,
  spawnRoundEncounter,
  stepSimulation,
  triggerQuickDrawSlowMo,
  triggerReload,
} from './rules';

test('Round 1 starts with Hulk boss and Thor (Storm Call) power, and headshots award +2x combo', () => {
  const sim = createInitialSimulation('backbench');
  assert.equal(sim.wave, 1);
  assert.equal(getRoundConfig(1).bossType, 'hulk');
  assert.equal(getPowerForRound(1).id, 'thor_odin');

  const hulk = sim.enemies[0];
  assert.equal(hulk.type, 'hulk');
  const startHp = hulk.hp;

  // Aim at Hulk headshot zone (upper head hitbox)
  const effectiveRadius = hulk.radius * Math.max(0.92, hulk.scale) * 1.42;
  const headY = hulk.y - effectiveRadius * 0.42;
  const res = resolveShot(sim, hulk.x, headY);

  assert.equal(res.hit, true);
  assert.equal(res.headshot, true);
  assert.equal(hulk.hp, startHp - 2);
  assert.equal(sim.combo, 3); // started at 1, +2 for headshot
  assert.equal(sim.ammo, MAX_AMMO - 1);
  assert.ok(res.scoreDelta >= 360);
});

test('Hero Shield deflects Hulk thrown stone back into Hulk for 3 heavy damage', () => {
  const sim = createInitialSimulation('backbench');
  const hulk = sim.enemies[0];
  hulk.x = 0.56;
  hulk.y = 0.54;
  const startHp = hulk.hp;

  const stone = spawnEnemy(sim, 'stone', () => 0.5);
  stone.x = 0.44;
  stone.y = 0.54;
  stone.scale = 0.9;
  sim.enemies.push(stone);

  const deflected = applyHeroShieldDeflection(sim, 0.44, 0.54);
  assert.equal(deflected, 1);
  assert.equal(stone.state, 'deflected');

  for (let i = 0; i < 10; i++) {
    stepSimulation(
      sim,
      0.03,
      {
        aimPoints: [{ x: 0.5, y: 0.5 }],
        eraserActive: false,
        eraserX: 0.5,
        eraserY: 0.5,
        handHolstered: false,
      },
      () => 0.5
    );
  }
  assert.equal(hulk.hp, startHp - 3);
});

test('Round 2 Loki uses Mirror Duplication with Iron Man power and defeating real Loki shatters clones', () => {
  const sim = createInitialSimulation('backbench');
  sim.wave = 2;
  spawnRoundEncounter(sim, 2, () => 0.5);

  assert.equal(getPowerForRound(2).id, 'tony_stark');
  const loki = sim.enemies[0];
  assert.equal(loki.type, 'loki');

  const clones = spawnLokiDuplicates(sim, loki, () => 0.5);
  assert.equal(clones.length, 2);
  assert.equal(sim.enemies.filter((e) => e.type === 'loki_clone').length, 2);

  // Drop Loki to 1 HP and finish him off — all clones must shatter immediately
  loki.hp = 1;
  const res = resolveShot(sim, loki.x, loki.y);
  assert.equal(res.hit, true);
  assert.equal(res.killed, true);
  assert.equal(
    sim.enemies.filter((e) => e.type === 'loki_clone' && e.state !== 'ko').length,
    0
  );
});

test('Round 3 Doctor Strange throws Sigil Rings countered by Captain Marvel and Hero Shield', () => {
  const sim = createInitialSimulation('backbench');
  sim.wave = 3;
  spawnRoundEncounter(sim, 3, () => 0.5);

  assert.equal(getPowerForRound(3).id, 'captain_marvel');
  const strange = sim.enemies[0];
  assert.equal(strange.type, 'strange');

  // Advance until Doctor Strange triggers Sigil Ring throw
  let threwSigil = false;
  for (let i = 0; i < 65; i++) {
    const ev = stepSimulation(
      sim,
      0.04,
      {
        aimPoints: [{ x: 0.5, y: 0.5 }],
        eraserActive: false,
        eraserX: 0.5,
        eraserY: 0.5,
        handHolstered: false,
      },
      () => 0.5
    );
    if (ev.abilityTriggered === 'CHAKRA RING THROW!') {
      threwSigil = true;
      break;
    }
  }
  assert.equal(threwSigil, true);
  const chakra = sim.enemies.find((e) => e.type === 'chakra');
  assert.ok(chakra, 'Expected spinning Sigil Ring projectile to spawn');

  const deflected = applyHeroShieldDeflection(sim, chakra!.x, chakra!.y);
  assert.equal(deflected, 1);
  assert.equal(chakra!.state, 'deflected');
});

test('Round 4 Scarlet Witch conjures Red & Black Chaos Smoke clouds with Thanos Void Nexus power', () => {
  const sim = createInitialSimulation('backbench');
  sim.wave = 4;
  spawnRoundEncounter(sim, 4, () => 0.5);

  assert.equal(getPowerForRound(4).id, 'thanos');
  assert.equal(sim.pageHazard, 'chaos_smoke');
  assert.ok(sim.smokeClouds.length >= 2);
  const firstCloud = sim.smokeClouds[0];
  assert.equal(isPointInSmokeCloud(firstCloud.x, firstCloud.y, sim.smokeClouds), true);

  // Advance until Scarlet Witch spawns additional void smoke + orb
  let smokeAbility = false;
  for (let i = 0; i < 70; i++) {
    const ev = stepSimulation(
      sim,
      0.04,
      {
        aimPoints: [{ x: 0.5, y: 0.5 }],
        eraserActive: false,
        eraserX: 0.5,
        eraserY: 0.5,
        handHolstered: false,
      },
      () => 0.5
    );
    if (ev.abilityTriggered === 'RED & BLACK CHAOS SMOKE!') {
      smokeAbility = true;
      break;
    }
  }
  assert.equal(smokeAbility, true);
  assert.ok(sim.enemies.some((e) => e.type === 'chaos_orb'));
});

test('Round 5 Doctor Doom Quick-Draw slow-mo grants 4x critical and defeating Doctor Doom triggers Victory', () => {
  const sim = createInitialSimulation('backbench');
  sim.wave = MAX_ROUNDS;
  spawnRoundEncounter(sim, MAX_ROUNDS, () => 0.5);

  // Verify empty ammo & recharge
  sim.ammo = 0;
  const emptyShot = resolveShot(sim, 0.5, 0.34);
  assert.equal(emptyShot.hit, false);
  triggerReload(sim);
  assert.equal(sim.ammo, MAX_AMMO);

  const doom = sim.enemies[0];
  assert.equal(doom.type, 'doctor_doom');
  const startHp = doom.hp;

  // Quick-Draw slow-motion shot deals 4x critical damage to Doctor Doom
  triggerQuickDrawSlowMo(sim);
  const crit = resolveShot(sim, doom.x, doom.y);
  assert.equal(crit.hit, true);
  assert.equal(crit.critical, true);
  assert.equal(doom.hp, startHp - 4);

  // Finish off Doctor Doom and step past his KO animation to trigger Victory!
  doom.hp = 1;
  const finishingBlow = resolveShot(sim, doom.x, doom.y);
  assert.equal(finishingBlow.killed, true);

  let victoryTriggered = false;
  for (let i = 0; i < 30; i++) {
    const ev = stepSimulation(
      sim,
      0.04,
      {
        aimPoints: [{ x: 0.5, y: 0.5 }],
        eraserActive: false,
        eraserX: 0.5,
        eraserY: 0.5,
        handHolstered: false,
      },
      () => 0.5
    );
    if (ev.victory) {
      victoryTriggered = true;
      break;
    }
  }
  assert.equal(victoryTriggered, true);
  assert.equal(sim.pendingVictory, true);
});

test('Quick-Draw Showdown transitions holster -> waiting -> draw -> player reaction win', () => {
  const sim = createInitialSimulation('showdown');
  assert.equal(sim.showdown?.phase, 'holster');

  stepSimulation(
    sim,
    0.04,
    {
      aimPoints: [{ x: 0.5, y: 0.9 }],
      eraserActive: false,
      eraserX: 0.5,
      eraserY: 0.9,
      handHolstered: true,
    },
    () => 0.5
  );
  assert.equal(sim.showdown?.phase, 'waiting');

  let bellHeard = false;
  for (let i = 0; i < 80; i++) {
    const ev = stepSimulation(
      sim,
      0.04,
      {
        aimPoints: [{ x: 0.5, y: 0.9 }],
        eraserActive: false,
        eraserX: 0.5,
        eraserY: 0.9,
        handHolstered: true,
      },
      () => 0.5
    );
    if (ev.thunderBell) {
      bellHeard = true;
      break;
    }
  }
  assert.equal(bellHeard, true);
  assert.equal(sim.showdown?.phase, 'draw');

  const boss = sim.enemies[0];
  stepSimulation(
    sim,
    0.04,
    {
      aimPoints: [{ x: boss.x, y: boss.y }],
      eraserActive: false,
      eraserX: 0.5,
      eraserY: 0.5,
      handHolstered: false,
    },
    () => 0.5
  );
  const res = resolveShot(sim, boss.x, boss.y);
  assert.equal(res.hit, true);
  assert.equal(sim.showdown?.playerWins, 1);
  assert.equal(sim.showdown?.roundReactionsMs.length, 1);
});

test('Defeating Doctor Doom unlocks Dual-Wield Rift Mode and Spectrum Prime Core, but losing in Round 5 does not', () => {
  const loss = computeUnlocks(DEFAULT_PROGRESS, {
    mode: 'backbench',
    score: 1200,
    wave: 5,
    doomDefeated: false,
    showdownWon: false,
  });
  assert.equal(loss.next.dualWieldUnlocked, false);
  assert.ok(!loss.next.unlockedPens.includes('glitter'));
  assert.ok(!loss.newlyUnlocked.includes('Dual-Wield Rift Mode'));

  const win = computeUnlocks(DEFAULT_PROGRESS, {
    mode: 'backbench',
    score: 4200,
    wave: 5,
    doomDefeated: true,
    showdownWon: false,
  });
  assert.equal(win.next.dualWieldUnlocked, true);
  assert.ok(win.next.unlockedPens.includes('black'));
  assert.ok(win.next.unlockedPens.includes('red'));
  assert.ok(win.next.unlockedPens.includes('glitter'));
  assert.ok(win.newlyUnlocked.includes('Dual-Wield Rift Mode'));
});
