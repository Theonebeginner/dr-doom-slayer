import { DIFFICULTIES } from '../../types/settings';
import type { EnemyEntity } from '../types';
import type { ShotResolution, SimulationEvents } from './types';
import { MAX_AMMO, HIT_STOP_LIGHT_SEC, HIT_STOP_HEAVY_SEC, QUICK_DRAW_SLOWMO_SEC } from './config';
import { getPowerForSlot, getRoundConfig } from './config';
import type { SimulationState } from './state';
import { isPointInSmokeCloud, isDeflectableProjectile } from './enemies';

export const emptyShotResolution: ShotResolution = {
  hit: false,
  enemyId: null,
  enemyType: null,
  headshot: false,
  critical: false,
  killed: false,
  scoreDelta: 0,
  comboDelta: 0,
  spawnedEntities: [],
  hitX: 0,
  hitY: 0,
  inSmokeCloud: false,
};

/**
 * Resolves a single shot using the active round's Hero Power at normalized (aimX, aimY).
 */
export function resolveShot(
  sim: SimulationState,
  aimX: number,
  aimY: number
): ShotResolution {
  const empty: ShotResolution = {
    ...emptyShotResolution,
    hitX: aimX,
    hitY: aimY,
    inSmokeCloud: isPointInSmokeCloud(aimX, aimY, sim.smokeClouds),
  };

  if (sim.ammo <= 0) {
    return empty;
  }

  sim.ammo = Math.max(0, sim.ammo - 1);
  sim.shotsFired += 1;

  // Showdown mode timing checks
  if (sim.mode === 'showdown' && sim.showdown) {
    const sd = sim.showdown;
    if (sd.phase === 'waiting') {
      sd.foulWarning = 'FOUL! Too early — wait for the Citadel Bell!';
      sd.enemyWins += 1;
      sd.phase = 'resolved';
      sd.phaseTimer = 1.65;
      sd.lastRoundMessage = `False start! ${getRoundConfig(sd.round).bossName} takes the round.`;
      return empty;
    }
    if (sd.phase !== 'draw') {
      return empty;
    }
  }

  // Find closest hit living enemy (prioritize approaching projectiles/higher scale)
  let bestTarget: EnemyEntity | null = null;
  let bestDist = Infinity;
  let isHeadshot = false;
  let isCritical = false;

  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i];
    if (e.state === 'ko' || e.state === 'deflected') continue;

    // Generous arcade hit-box for crisp webcam finger-gun accuracy
    const effectiveRadius = e.radius * Math.max(0.92, e.scale) * 1.42;
    const dist = Math.hypot(aimX - e.x, aimY - e.y);

    // Headshot / Critical weakspot zone on bosses (upper head/helmet/mask)
    const headCenterY = e.y - effectiveRadius * 0.42;
    const headDist = Math.hypot(aimX - e.x, aimY - headCenterY);
    const headRadius = effectiveRadius * 0.56;

    if (dist <= effectiveRadius || headDist <= headRadius) {
      // Slightly prioritize incoming projectiles when overlapping boss
      const scoreDist = e.isBoss ? dist + 0.02 : dist;
      if (scoreDist < bestDist) {
        bestDist = scoreDist;
        bestTarget = e;
        isHeadshot = e.isBoss && headDist <= headRadius;
        isCritical = sim.slowMoTimer > 0 && (isHeadshot || e.isBoss);
      }
    }
  }

  if (!bestTarget) {
    if (sim.mode !== 'showdown') {
      sim.combo = 1;
    }
    return empty;
  }

  sim.shotsHit += 1;
  const activePower = getPowerForSlot(sim.activePowerSlot);
  const dmg = isCritical
    ? 4
    : isHeadshot && bestTarget.isBoss
      ? 2
      : activePower.baseDamage;

  bestTarget.hp -= dmg;
  bestTarget.hitFlash = 0.1;

  const killed = bestTarget.hp <= 0;
  sim.hitStopTimer = Math.max(
    sim.hitStopTimer,
    isHeadshot || isCritical || killed ? HIT_STOP_HEAVY_SEC : HIT_STOP_LIGHT_SEC
  );

  // Combo & Score
  const comboGain = isHeadshot ? 2 : 1;
  sim.combo = Math.min(20, sim.combo + comboGain);
  sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
  if (isHeadshot) sim.headshots += 1;

  const basePts = bestTarget.type === 'doctor_doom'
    ? 320
    : bestTarget.isBoss
      ? 180
      : bestTarget.type === 'loki_clone'
        ? 110
        : 130;

  const mult = isCritical ? 3 : isHeadshot ? 2 : 1;
  const scoreDelta = Math.round(
    basePts * mult * (1 + (sim.combo - 1) * 0.15) * DIFFICULTIES[sim.difficulty].scoreMult
  );
  sim.score += scoreDelta;

  const spawnedEntities: EnemyEntity[] = [];

  if (killed) {
    bestTarget.state = 'ko';
    bestTarget.koTimer = bestTarget.isBoss ? 0.55 : 0.34;
    bestTarget.koVelX = (aimX < bestTarget.x ? 1 : -1) * 0.32;
    bestTarget.koVelY = -0.32;

    // If real Loki is defeated, shatter all remaining echo clones immediately!
    if (bestTarget.type === 'loki') {
      for (let i = 0; i < sim.enemies.length; i++) {
        const other = sim.enemies[i];
        if (other.type === 'loki_clone' && other.state !== 'ko') {
          other.hp = 0;
          other.state = 'ko';
          other.koTimer = 0.25;
        }
      }
    }

    // Showdown win resolution
    if (sim.mode === 'showdown' && sim.showdown && sim.showdown.phase === 'draw') {
      const sd = sim.showdown;
      const reaction = Math.round(sd.drawElapsedMs);
      sd.roundReactionsMs.push(reaction);
      sd.playerWins += 1;
      sd.phase = 'resolved';
      sd.phaseTimer = 1.85;
      sd.lastRoundMessage = `DRAW WIN! ${reaction} ms vs ${getRoundConfig(sd.round).bossName}`;
    }
  } else {
    // Headshots interrupt boss telegraphs!
    bestTarget.telegraphProgress = Math.max(
      0,
      bestTarget.telegraphProgress - (isHeadshot ? 0.55 : 0.25)
    );
  }

  return {
    hit: true,
    enemyId: bestTarget.id,
    enemyType: bestTarget.type,
    headshot: isHeadshot,
    critical: isCritical,
    killed,
    scoreDelta,
    comboDelta: comboGain,
    spawnedEntities,
    hitX: bestTarget.x,
    hitY: bestTarget.y,
    inSmokeCloud: empty.inSmokeCloud,
  };
}

export function triggerReload(sim: SimulationState): boolean {
  sim.ammo = sim.maxAmmo;
  sim.reloadAnimTimer = 0.45;
  return true;
}

export function triggerQuickDrawSlowMo(sim: SimulationState): boolean {
  sim.slowMoTimer = QUICK_DRAW_SLOWMO_SEC;
  sim.bossQuickDrawWindow = 0;
  return true;
}

/**
 * Applies the Hero Shield (Open Palm / Space): deflects incoming Boulders, Sigil Rings,
 * Void Orbs, and Arcane Bolts straight back into the boss for heavy bonus damage!
 */
export function applyHeroShieldDeflection(
  sim: SimulationState,
  shieldX: number,
  shieldY: number
): number {
  let deflectedCount = 0;
  const shieldRadius = 0.26;

  for (let i = 0; i < sim.enemies.length; i++) {
    const e = sim.enemies[i];
    if (!isDeflectableProjectile(e.type) || e.state === 'ko' || e.state === 'deflected') continue;

    const dist = Math.hypot(e.x - shieldX, e.y - shieldY);
    if (dist <= shieldRadius || e.scale >= 0.85) {
      const target =
        sim.enemies.find((other) => other.isBoss && other.state !== 'ko') ??
        sim.enemies.find(
          (other) => other.id !== e.id && other.state !== 'ko' && other.state !== 'deflected'
        );
      e.state = 'deflected';
      e.hasAttackToken = false;
      e.telegraphProgress = 0;
      if (target) {
        const dx = target.x - e.x;
        const dy = target.y - e.y;
        const len = Math.max(0.001, Math.hypot(dx, dy));
        e.vx = (dx / len) * 1.15;
        e.vy = (dy / len) * 1.15;
      } else {
        e.vx = (e.x - shieldX) * 2.1;
        e.vy = -0.95;
      }
      e.stateTimer = 0.95;
      sim.deflections += 1;
      sim.score += 180 * sim.combo;
      deflectedCount += 1;
    }
  }
  return deflectedCount;
}

export function damagePlayer(sim: SimulationState, amount: number, events: SimulationEvents): void {
  if (sim.pendingDefeat) return;
  sim.hp = Math.max(0, sim.hp - amount);
  sim.combo = 1;
  events.playerHurt = true;
  if (sim.hp <= 0) {
    sim.pendingDefeat = true;
    sim.defeatDelayTimer = 0.55;
  }
}
