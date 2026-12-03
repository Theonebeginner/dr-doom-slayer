import type { EnemyEntity, EnemyType } from '../types';
import { ROUND_CONFIGS } from './config';

function makeBaseEntity(id: number, type: EnemyType, side: 'left' | 'right'): EnemyEntity {
  return {
    id,
    type,
    isBoss: false,
    x: 0.5,
    y: 0.45,
    vx: 0,
    vy: 0,
    baseX: 0.5,
    baseY: 0.45,
    radius: 0.056,
    hp: 1,
    maxHp: 1,
    age: 0,
    phase: 0,
    state: 'active',
    stateTimer: 0,
    telegraphProgress: 0,
    hasAttackToken: false,
    hitFlash: 0,
    koTimer: 0,
    koVelX: 0,
    koVelY: 0,
    scale: 1,
    alpha: 1,
    side,
    abilityTimer: 0,
    bossBellCooldown: 0,
    activeAbilityTag: null,
  };
}

export function buildEntityFromType(
  id: number,
  type: EnemyType,
  rng: () => number
): EnemyEntity {
  const side: 'left' | 'right' = rng() < 0.5 ? 'left' : 'right';
  const e = makeBaseEntity(id, type, side);

  switch (type) {
    case 'hulk':
      return {
        ...e, isBoss: true, x: 0.5, y: 0.54, vx: 0.115, baseX: 0.5, baseY: 0.54,
        radius: 0.112, hp: ROUND_CONFIGS[0].bossHp, maxHp: ROUND_CONFIGS[0].bossHp,
        stateTimer: 1.05, side: 'right', abilityTimer: 0.7,
      };
    case 'loki':
      return {
        ...e, isBoss: true, x: 0.52, y: 0.44, vx: 0.11, vy: 0.036, baseX: 0.52, baseY: 0.44,
        radius: 0.095, hp: ROUND_CONFIGS[1].bossHp, maxHp: ROUND_CONFIGS[1].bossHp,
        stateTimer: 1.15, side: 'right', abilityTimer: 0.65,
      };
    case 'loki_clone': {
      const x = 0.22 + rng() * 0.56;
      const y = 0.28 + rng() * 0.4;
      return {
        ...e, x, y, vx: (rng() < 0.5 ? -1 : 1) * 0.045, vy: (rng() - 0.5) * 0.03,
        baseX: x, baseY: y, radius: 0.075, phase: rng() * Math.PI * 2,
        stateTimer: 1.4 + rng() * 0.8, hitFlash: 0.1, scale: 0.94, alpha: 0.88,
        activeAbilityTag: 'CLONE',
      };
    }
    case 'strange':
      return {
        ...e, isBoss: true, x: 0.5, y: 0.36, vx: 0.068, vy: 0.032, baseX: 0.5, baseY: 0.36,
        radius: 0.098, hp: ROUND_CONFIGS[2].bossHp, maxHp: ROUND_CONFIGS[2].bossHp,
        stateTimer: 1.2, side: 'right', abilityTimer: 0.75,
      };
    case 'scarlet_witch':
      return {
        ...e, isBoss: true, x: 0.5, y: 0.38, vx: 0.065, vy: 0.035, baseX: 0.5, baseY: 0.38,
        radius: 0.098, hp: ROUND_CONFIGS[3].bossHp, maxHp: ROUND_CONFIGS[3].bossHp,
        stateTimer: 1.15, side: 'right', abilityTimer: 0.75,
      };
    case 'doctor_doom':
      return {
        ...e, isBoss: true, x: 0.5, y: 0.34, vx: 0.065, vy: 0.025, baseX: 0.5, baseY: 0.34,
        radius: 0.115, hp: ROUND_CONFIGS[4].bossHp, maxHp: ROUND_CONFIGS[4].bossHp,
        stateTimer: 1.25, hasAttackToken: true, side: 'right', abilityTimer: 0.85, bossBellCooldown: 5.5,
      };
    case 'stone': {
      const startX = 0.25 + rng() * 0.5;
      const startY = 0.36 + rng() * 0.22;
      return {
        ...e, x: startX, y: startY, vx: (rng() - 0.5) * 0.08, vy: -0.025,
        baseX: startX, baseY: startY, radius: 0.055, phase: rng() * Math.PI * 2,
        scale: 0.46, activeAbilityTag: 'STONE THROW',
      };
    }
    case 'chakra': {
      const startX = 0.24 + rng() * 0.52;
      const startY = 0.26 + rng() * 0.34;
      return {
        ...e, x: startX, y: startY, vx: (rng() - 0.5) * 0.085, vy: 0.018,
        baseX: startX, baseY: startY, phase: rng() * Math.PI * 2,
        scale: 0.45, activeAbilityTag: 'CHAKRA',
      };
    }
    case 'chaos_orb': {
      const startX = 0.24 + rng() * 0.52;
      const startY = 0.28 + rng() * 0.38;
      return {
        ...e, x: startX, y: startY, vx: (rng() - 0.5) * 0.065, vy: (rng() - 0.5) * 0.04,
        baseX: startX, baseY: startY, phase: rng() * Math.PI * 2,
        scale: 0.48, alpha: 0.96, activeAbilityTag: 'VOID SMOKE',
      };
    }
    case 'doom_orb': {
      const startX = 0.24 + rng() * 0.52;
      const startY = 0.25 + rng() * 0.3;
      return {
        ...e, x: startX, y: startY, vx: (rng() - 0.5) * 0.075, vy: 0.02,
        baseX: startX, baseY: startY, phase: rng() * Math.PI * 2,
        scale: 0.46, activeAbilityTag: 'DOOM ORB',
      };
    }
  }
}
