import type { SimulationState } from './state';
import { MAX_CONCURRENT_ATTACK_TOKENS, MAX_ROUNDS } from './config';
import { getRoundConfig } from './config';
import { spawnRoundEncounter, spawnShowdownBoss } from './enemies';
import { applyHeroShieldDeflection, damagePlayer } from './combat';
import { stepActiveEntity } from './bossAi';
import type { SimulationEvents } from './types';

export interface SimulationInput {
  aimPoints: Array<{ x: number; y: number }>;
  eraserActive: boolean;
  eraserX: number;
  eraserY: number;
  handHolstered: boolean;
}

export const emptyEvents: SimulationEvents = {
  shotFired: false,
  dryClick: false,
  hit: false,
  headshot: false,
  reloaded: false,
  shieldBlocked: false,
  projectileDeflected: false,
  abilityTriggered: null,
  smokeCloak: false,
  thunderBell: false,
  roundAdvanced: false,
  playerHurt: false,
  bossDefeated: false,
  victory: false,
};

function updateKoEnemies(sim: SimulationState): void {
  for (let i = sim.enemies.length - 1; i >= 0; i--) {
    const e = sim.enemies[i];
    if (e.state === 'ko' && e.koTimer <= 0) {
      sim.enemies.splice(i, 1);
    }
  }
}

function stepShowdown(
  sim: SimulationState,
  simDt: number,
  handHolstered: boolean,
  events: SimulationEvents
): void {
  const sd = sim.showdown!;
  sd.phaseTimer += simDt;
  const cfg = getRoundConfig(sd.round);

  if (sd.phase === 'holster') {
    sd.foulWarning = null;
    if (handHolstered) {
      sd.phase = 'waiting';
      sd.phaseTimer = 0;
      sd.lastRoundMessage = `Hold steady... wait for the Citadel Bell vs ${cfg.bossName}!`;
    } else {
      sd.lastRoundMessage = `Round ${sd.round}: ${cfg.bossName} — Drop hand (or hold Q) to holster`;
    }
    return;
  }

  if (sd.phase === 'waiting') {
    if (!handHolstered && sd.phaseTimer < sd.waitDuration - 0.05) {
      sd.phase = 'holster';
      sd.phaseTimer = 0;
      sd.lastRoundMessage = 'Stay holstered until the Citadel Bell!';
      return;
    }
    if (sd.phaseTimer >= sd.waitDuration) {
      sd.phase = 'draw';
      sd.phaseTimer = 0;
      sd.drawElapsedMs = 0;
      sd.lastRoundMessage = `DRAW! STRIKE ${cfg.bossName.toUpperCase()}!`;
      sim.ammo = sim.maxAmmo;
      events.thunderBell = true;
    }
    return;
  }

  if (sd.phase === 'draw') {
    sd.drawElapsedMs += simDt * 1000;
    const boss = sim.enemies[0];
    if (boss) boss.telegraphProgress = Math.min(1, sd.drawElapsedMs / sd.enemyDrawMs);
    if (sd.drawElapsedMs >= sd.enemyDrawMs) {
      sd.enemyWins += 1;
      sd.phase = 'resolved';
      sd.phaseTimer = 1.75;
      sd.lastRoundMessage = `Too slow! ${cfg.bossName} struck in ${Math.round(sd.enemyDrawMs)} ms.`;
      damagePlayer(sim, 1, events);
    }
    return;
  }

  if (sd.phase === 'resolved') {
    sd.phaseTimer -= simDt * 2;
    if (sd.phaseTimer <= 0) {
      if (sd.round >= sd.maxRounds || sd.playerWins >= 3 || sd.enemyWins >= 3) {
        if (sd.playerWins > sd.enemyWins) {
          sim.pendingVictory = true;
          events.victory = true;
        } else {
          sim.pendingDefeat = true;
          sim.defeatDelayTimer = 0.4;
        }
      } else {
        sd.round += 1;
        sim.wave = sd.round;
        sd.phase = 'holster';
        sd.phaseTimer = 0;
        sd.waitDuration = 1.4 + ((sd.round * 0.57) % 1.5);
        sd.enemyDrawMs = Math.max(480, 960 - (sd.round - 1) * 95);
        sd.foulWarning = null;
        sim.ammo = sim.maxAmmo;
        spawnShowdownBoss(sim, sd.round);
        sim.roundTransitionActive = true;
        sim.roundTransitionProgress = 0;
        events.roundAdvanced = true;
      }
    }
  }
}

export function stepSimulation(
  sim: SimulationState,
  rawDt: number,
  input: SimulationInput,
  rng: () => number = Math.random
): SimulationEvents {
  const dt = Math.min(rawDt, 0.05);
  const events: SimulationEvents = { ...emptyEvents };

  if (sim.reloadAnimTimer > 0) sim.reloadAnimTimer = Math.max(0, sim.reloadAnimTimer - dt);
  if (sim.roundTransitionActive) {
    sim.roundTransitionProgress += dt * 1.35;
    if (sim.roundTransitionProgress >= 1) {
      sim.roundTransitionActive = false;
      sim.roundTransitionProgress = 0;
    }
  }
  if (sim.pendingDefeat) {
    sim.defeatDelayTimer -= dt;
    return events;
  }
  if (sim.pendingVictory) return events;

  if (sim.hitStopTimer > 0) {
    sim.hitStopTimer = Math.max(0, sim.hitStopTimer - dt);
    for (let i = 0; i < sim.enemies.length; i++) {
      sim.enemies[i].hitFlash = Math.max(0, sim.enemies[i].hitFlash - dt);
    }
    return events;
  }

  const timeScale = sim.slowMoTimer > 0 ? 0.34 : 1.0;
  if (sim.slowMoTimer > 0) sim.slowMoTimer = Math.max(0, sim.slowMoTimer - dt);
  const simDt = dt * timeScale;
  sim.elapsedSec += simDt;

  if (sim.mode === 'showdown' && sim.showdown) {
    stepShowdown(sim, simDt, input.handHolstered, events);
    updateKoEnemies(sim);
    return events;
  }

  if (input.eraserActive) {
    const deflected = applyHeroShieldDeflection(sim, input.eraserX, input.eraserY);
    if (deflected > 0) events.projectileDeflected = true;
  }

  const tokenCtx = { used: 0 };
  let activeNonBossCount = 0;
  for (let i = 0; i < sim.enemies.length; i++) {
    const en = sim.enemies[i];
    if (en.state !== 'ko') {
      if (en.hasAttackToken) tokenCtx.used++;
      if (!en.isBoss) activeNonBossCount++;
    }
  }
  if (tokenCtx.used > MAX_CONCURRENT_ATTACK_TOKENS) {
    tokenCtx.used = MAX_CONCURRENT_ATTACK_TOKENS;
  }

  for (let i = 0; i < sim.enemies.length; i++) {
    stepActiveEntity(sim.enemies[i], sim, dt, simDt, input, events, tokenCtx, activeNonBossCount, rng);
  }

  if (sim.bossQuickDrawWindow > 0) sim.bossQuickDrawWindow = Math.max(0, sim.bossQuickDrawWindow - dt);

  for (let i = sim.smokeClouds.length - 1; i >= 0; i--) {
    const c = sim.smokeClouds[i];
    c.x += c.vx * simDt;
    c.y += c.vy * simDt;
    if (c.x < 0.16 || c.x > 0.84) c.vx *= -1;
    if (c.y < 0.18 || c.y > 0.78) c.vy *= -1;
    c.life -= simDt;
    if (c.life <= 0) sim.smokeClouds.splice(i, 1);
  }

  for (let i = sim.arcaneMarks.length - 1; i >= 0; i--) {
    const m = sim.arcaneMarks[i];
    m.progress = Math.min(1, m.progress + simDt * 2.2);
    m.life -= simDt;
    if (m.life <= 0) sim.arcaneMarks.splice(i, 1);
  }

  updateKoEnemies(sim);

  const bossAliveOrAnimating = sim.enemies.some((e) => e.isBoss);
  if (!bossAliveOrAnimating && !sim.pendingDefeat && !sim.pendingVictory) {
    events.bossDefeated = true;
    if (sim.mode !== 'endless' && sim.wave >= MAX_ROUNDS) {
      sim.pendingVictory = true;
      events.victory = true;
    } else {
      sim.wave += 1;
      sim.hp = Math.min(sim.maxHp, sim.hp + 1);
      sim.ammo = sim.maxAmmo;
      sim.roundTransitionActive = true;
      sim.roundTransitionProgress = 0;
      spawnRoundEncounter(sim, sim.wave, rng);
      events.roundAdvanced = true;
    }
  }

  return events;
}
