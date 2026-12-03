import type { EnemyEntity } from '../types';
import { applyHeroShieldDeflection, damagePlayer } from './combat';
import { HIT_STOP_HEAVY_SEC, MAX_CONCURRENT_ATTACK_TOKENS } from './config';
import { createSmokeCloud, spawnEnemy, spawnLokiDuplicates, isDeflectableProjectile, isPointInSmokeCloud } from './enemies';
import type { SimulationEvents, SimulationState, SimulationStepInput } from './types';

export function stepTelegraphCycle(
  e: EnemyEntity,
  sim: SimulationState,
  simDt: number,
  input: SimulationStepInput,
  events: SimulationEvents,
  tokenCtx: { used: number },
  cfg: {
    tag: string | null;
    chargeDuration: number;
    baseCooldown: number;
    rngCooldownScale: number;
    triggerAbilityOnStrike?: string;
    rng: () => number;
  }
): void {
  if (e.state === 'active') {
    e.stateTimer -= simDt;
    if (e.stateTimer <= 0 && tokenCtx.used < MAX_CONCURRENT_ATTACK_TOKENS) {
      e.state = 'telegraph';
      e.activeAbilityTag = cfg.tag;
      e.hasAttackToken = true;
      tokenCtx.used++;
      e.telegraphProgress = 0;
    }
  } else if (e.state === 'telegraph') {
    e.telegraphProgress += simDt / cfg.chargeDuration;
    if (e.telegraphProgress >= 1) {
      e.telegraphProgress = 0;
      e.hasAttackToken = false;
      e.state = 'active';
      e.activeAbilityTag = null;
      e.stateTimer =
        cfg.baseCooldown + (cfg.rngCooldownScale > 0 ? cfg.rng() * cfg.rngCooldownScale : 0);
      if (cfg.triggerAbilityOnStrike) {
        events.abilityTriggered = cfg.triggerAbilityOnStrike;
      }
      if (!input.eraserActive) {
        damagePlayer(sim, 1, events);
      } else {
        events.shieldBlocked = true;
      }
    }
  }
}

export function stepDeflectedProjectile(
  e: EnemyEntity,
  sim: SimulationState,
  simDt: number,
  events: SimulationEvents
): void {
  e.x += e.vx * simDt;
  e.y += e.vy * simDt;
  e.stateTimer -= simDt;
  for (let j = 0; j < sim.enemies.length; j++) {
    const other = sim.enemies[j];
    if (other.id === e.id || other.state === 'ko' || other.state === 'deflected') continue;
    if (Math.hypot(other.x - e.x, other.y - e.y) < other.radius + e.radius) {
      // Deflected stone/chakra/void slams into the boss for 3 heavy damage!
      other.hp -= other.isBoss ? 3 : other.hp;
      other.hitFlash = 0.16;
      if (other.hp <= 0) {
        other.hp = 0;
        other.state = 'ko';
        other.koTimer = other.isBoss ? 0.55 : 0.32;
        other.koVelX = e.vx * 0.25;
        other.koVelY = -0.3;
      }
      sim.score += 280 * sim.combo;
      sim.hitStopTimer = Math.max(sim.hitStopTimer, HIT_STOP_HEAVY_SEC);
      events.hit = true;
      e.state = 'ko';
      e.koTimer = 0.08;
      break;
    }
  }
  if (e.stateTimer <= 0 || e.x < 0 || e.x > 1 || e.y < 0 || e.y > 1) {
    e.state = 'ko';
    e.koTimer = 0.04;
  }
}

export function stepActiveEntity(
  e: EnemyEntity,
  sim: SimulationState,
  dt: number,
  simDt: number,
  input: SimulationStepInput,
  events: SimulationEvents,
  tokenCtx: { used: number },
  activeNonBossCount: number,
  rng: () => number
): void {
  e.age += simDt;
  e.hitFlash = Math.max(0, e.hitFlash - dt);

  if (e.state === 'ko') {
    e.koTimer -= dt;
    e.x += e.koVelX * dt;
    e.y += e.koVelY * dt;
    e.koVelY += 1.25 * dt;
    return;
  }
  if (e.state === 'deflected') {
    stepDeflectedProjectile(e, sim, simDt, events);
    return;
  }

  switch (e.type) {
    case 'hulk': {
      e.x += e.vx * simDt;
      if (e.x < 0.24 || e.x > 0.76) {
        e.vx *= -1;
        e.side = e.vx > 0 ? 'right' : 'left';
      }
      e.x = Math.max(0.24, Math.min(0.76, e.x));
      e.y = e.baseY + Math.abs(Math.sin(e.age * 2.6)) * -0.028;
      e.abilityTimer -= simDt;
      if (e.abilityTimer <= 0 && activeNonBossCount < 2) {
        e.abilityTimer = 3.1;
        const stone = spawnEnemy(sim, 'stone', rng);
        stone.x = e.x + (e.side === 'right' ? 0.07 : -0.07);
        stone.y = e.y - 0.05;
        sim.enemies.push(stone);
        events.abilityTriggered = 'HULK STONE THROW!';
      }
      stepTelegraphCycle(e, sim, simDt, input, events, tokenCtx, {
        tag: 'HULK SMASH!',
        chargeDuration: 1.45,
        baseCooldown: 3.8,
        rngCooldownScale: 0.9,
        triggerAbilityOnStrike: 'HULK SMASH!',
        rng,
      });
      return;
    }

    case 'loki': {
      e.x = 0.5 + Math.sin(e.age * 0.85 + e.phase) * 0.25;
      e.y = 0.42 + Math.cos(e.age * 1.15 + e.phase) * 0.08;
      e.abilityTimer -= simDt;
      if (e.abilityTimer <= 0) {
        e.abilityTimer = 4.6;
        if (spawnLokiDuplicates(sim, e, rng).length > 0) events.abilityTriggered = 'LOKI MIRROR CLONES!';
      }
      stepTelegraphCycle(e, sim, simDt, input, events, tokenCtx, {
        tag: 'SCEPTER BLAST',
        chargeDuration: 1.25,
        baseCooldown: 3.0,
        rngCooldownScale: 1.0,
        rng,
      });
      return;
    }

    case 'loki_clone': {
      e.x = Math.max(0.18, Math.min(0.82, e.x + e.vx * simDt));
      if (e.x <= 0.18 || e.x >= 0.82) e.vx *= -1;
      e.y = e.baseY + Math.sin(e.age * 1.7 + e.phase) * 0.022;
      stepTelegraphCycle(e, sim, simDt, input, events, tokenCtx, {
        tag: null,
        chargeDuration: 1.3,
        baseCooldown: 2.8,
        rngCooldownScale: 1.0,
        rng,
      });
      return;
    }

    case 'strange': {
      e.x = 0.5 + Math.sin(e.age * 0.78) * 0.26;
      e.y = 0.36 + Math.sin(e.age * 1.56) * 0.08;
      e.abilityTimer -= simDt;
      if (e.abilityTimer <= 0 && activeNonBossCount < 3) {
        e.abilityTimer = 2.6;
        const chakra = spawnEnemy(sim, 'chakra', rng);
        chakra.x = e.x;
        chakra.y = e.y + 0.02;
        sim.enemies.push(chakra);
        events.abilityTriggered = 'CHAKRA RING THROW!';
      }
      stepTelegraphCycle(e, sim, simDt, input, events, tokenCtx, {
        tag: 'ELDRITCH MANDALA',
        chargeDuration: 1.25,
        baseCooldown: 3.2,
        rngCooldownScale: 0,
        rng,
      });
      return;
    }

    case 'scarlet_witch': {
      e.x = 0.5 + Math.cos(e.age * 0.82) * 0.25;
      e.y = 0.38 + Math.sin(e.age * 1.25) * 0.09;
      e.abilityTimer -= simDt;
      if (e.abilityTimer <= 0) {
        e.abilityTimer = 3.0;
        sim.smokeClouds.push(createSmokeCloud(sim, e.x + (rng() - 0.5) * 0.16, e.y + 0.08, (rng() - 0.5) * 0.06, (rng() - 0.5) * 0.03));
        if (sim.smokeClouds.length > 5) sim.smokeClouds.shift();
        if (activeNonBossCount < 2) {
          const orb = spawnEnemy(sim, 'chaos_orb', rng);
          orb.x = e.x;
          orb.y = e.y + 0.04;
          sim.enemies.push(orb);
        }
        events.abilityTriggered = 'RED & BLACK CHAOS SMOKE!';
      }
      const prevAlpha = e.alpha;
      const targetAlpha = isPointInSmokeCloud(e.x, e.y, sim.smokeClouds) ? 0.52 : 0.98;
      e.alpha += (targetAlpha - e.alpha) * Math.min(1, dt * 6);
      if (prevAlpha > 0.72 && e.alpha <= 0.72) events.smokeCloak = true;
      stepTelegraphCycle(e, sim, simDt, input, events, tokenCtx, {
        tag: 'CHAOS HEX!',
        chargeDuration: 1.25,
        baseCooldown: 3.0,
        rngCooldownScale: 0,
        rng,
      });
      return;
    }

    case 'doctor_doom': {
      e.x = 0.5 + Math.sin(e.age * 0.68) * 0.24;
      e.y = 0.34 + Math.sin(e.age * 1.15) * 0.06;
      e.abilityTimer -= simDt;
      if (e.abilityTimer <= 0) {
        e.abilityTimer = 2.9;
        if (activeNonBossCount < 2) {
          const orb = spawnEnemy(sim, 'doom_orb', rng);
          orb.x = e.x;
          orb.y = e.y + 0.05;
          sim.enemies.push(orb);
        }
        sim.arcaneMarks.push({ id: sim.nextEntityId++, x: 0.24 + rng() * 0.52, y: 0.4 + rng() * 0.36, size: 0.13, progress: 0, life: 4.2, maxLife: 4.2, color: '#22c55e' });
        if (sim.arcaneMarks.length > 4) sim.arcaneMarks.shift();
        events.abilityTriggered = 'DOOM ARCANE BOLT!';
      }
      e.bossBellCooldown -= simDt;
      if (e.bossBellCooldown <= 0) {
        e.bossBellCooldown = 7.2;
        sim.bossQuickDrawWindow = 3.6;
        events.thunderBell = true;
      }
      e.activeAbilityTag = e.telegraphProgress > 0.35 ? 'DOOM LIGHTNING!' : null;
      e.telegraphProgress += simDt * 0.22;
      if (e.telegraphProgress >= 1) {
        e.telegraphProgress = 0;
        if (!input.eraserActive) damagePlayer(sim, 1, events);
        else events.shieldBlocked = true;
      }
      return;
    }

    default:
      if (isDeflectableProjectile(e.type)) {
        const curveFreq = e.type === 'chakra' ? 2.4 : e.type === 'chaos_orb' ? 1.6 : 1.1;
        const curveAmp = e.type === 'chakra' ? 0.11 : e.type === 'stone' ? 0.05 : 0.08;
        e.x = Math.max(0.14, Math.min(0.86, e.x + (e.vx + Math.sin(e.age * curveFreq + e.phase) * curveAmp) * simDt));
        e.y = Math.max(0.14, Math.min(0.84, e.y + (e.vy + Math.cos(e.age * 1.4 + e.phase) * 0.04 + 0.015) * simDt));
        const approachSpeed = e.type === 'chakra' ? 0.125 : e.type === 'doom_orb' ? 0.13 : 0.115;
        e.scale += approachSpeed * simDt;
        e.telegraphProgress = Math.max(0, (e.scale - 0.85) / 0.6);
        if (e.scale >= 1.45) {
          if (input.eraserActive) {
            applyHeroShieldDeflection(sim, input.eraserX, input.eraserY);
            events.projectileDeflected = true;
          } else {
            damagePlayer(sim, 1, events);
            e.state = 'ko';
            e.koTimer = 0.05;
          }
        }
      }
  }
}
