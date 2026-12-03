import type { EnemyEntity, EnemyType, SmokeCloudHazard } from '../types';
import { getBossScaledHp, getRoundConfig, MAX_ROUNDS } from './config';
import { buildEntityFromType } from './spawnPresets';
import type { SimulationState } from './state';

export function spawnRoundEncounter(
  sim: SimulationState,
  round: number,
  rng: () => number = Math.random
): void {
  const cfg = getRoundConfig(round);
  sim.enemies = [];
  sim.smokeClouds = [];
  sim.arcaneMarks = [];
  sim.bossQuickDrawWindow = 0;

  const boss = spawnEnemy(sim, cfg.bossType, rng);
  boss.hp = getBossScaledHp(boss.hp, round, sim.difficulty, sim.mode);
  boss.maxHp = boss.hp;
  sim.enemies.push(boss);

  const cycleRound = ((Math.max(1, round) - 1) % MAX_ROUNDS) + 1;
  if (cycleRound === 1) {
    sim.pageHazard = 'seismic_shock';
  } else if (cycleRound === 4) {
    sim.pageHazard = 'chaos_smoke';
    sim.smokeClouds.push(
      createSmokeCloud(sim, 0.34, 0.45, 0.032, 0.015),
      createSmokeCloud(sim, 0.68, 0.56, -0.028, -0.014)
    );
  } else if (cycleRound === 5) {
    sim.pageHazard = 'arcane_sigils';
  } else {
    sim.pageHazard = 'none';
  }
}

export function createSmokeCloud(
  sim: SimulationState,
  x: number,
  y: number,
  vx: number,
  vy: number
): SmokeCloudHazard {
  return {
    id: sim.nextEntityId++,
    x,
    y,
    vx,
    vy,
    radius: 0.135,
    life: 6.5,
    maxLife: 6.5,
    phase: (sim.nextEntityId * 1.37) % (Math.PI * 2),
  };
}

export function spawnEnemy(
  sim: SimulationState,
  type: EnemyType,
  rng: () => number = Math.random
): EnemyEntity {
  return buildEntityFromType(sim.nextEntityId++, type, rng);
}

export function spawnLokiDuplicates(
  sim: SimulationState,
  loki: EnemyEntity,
  rng: () => number = Math.random
): EnemyEntity[] {
  const existingClones = sim.enemies.filter((e) => e.type === 'loki_clone' && e.state !== 'ko').length;
  if (existingClones >= 3) return [];

  const lanes = [0.26, 0.5, 0.74];
  const realLaneIdx = Math.floor(rng() * 3);
  loki.x = lanes[realLaneIdx] + (rng() - 0.5) * 0.05;
  loki.y = 0.34 + rng() * 0.22;
  loki.hitFlash = 0.12;

  const created: EnemyEntity[] = [];
  for (let i = 0; i < lanes.length; i++) {
    if (i === realLaneIdx) continue;
    const clone = spawnEnemy(sim, 'loki_clone', rng);
    clone.x = lanes[i] + (rng() - 0.5) * 0.05;
    clone.y = 0.34 + rng() * 0.24;
    clone.baseX = clone.x;
    clone.baseY = clone.y;
    created.push(clone);
  }
  sim.enemies.push(...created);
  return created;
}

export function spawnShowdownBoss(sim: SimulationState, round: number): void {
  const cfg = getRoundConfig(round);
  const boss = spawnEnemy(sim, cfg.bossType, () => 0.5);
  boss.x = 0.5;
  boss.y = 0.46;
  boss.baseX = 0.5;
  boss.baseY = 0.46;
  boss.hp = 1;
  boss.maxHp = 1;
  boss.scale = 1.12;
  sim.enemies = [boss];
}

export function isPointInSmokeCloud(x: number, y: number, clouds: SmokeCloudHazard[]): boolean {
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    if (Math.hypot(x - c.x, y - c.y) <= c.radius) return true;
  }
  return false;
}

export function isDeflectableProjectile(type: EnemyType): boolean {
  return type === 'stone' || type === 'chakra' || type === 'chaos_orb' || type === 'doom_orb';
}
