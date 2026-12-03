import type { DifficultyId, GameMode } from '../../types/settings';
import { DIFFICULTIES } from '../../types/settings';
import type { EnemyType, PlayerPowerSpec } from '../types';

export const MAX_AMMO = 6;
export const MAX_HP = 5;
export const MAX_ROUNDS = 5;
export const MAX_CONCURRENT_ATTACK_TOKENS = 2;
export const QUICK_DRAW_SLOWMO_SEC = 0.85;
export const HIT_STOP_LIGHT_SEC = 0.035;
export const HIT_STOP_HEAVY_SEC = 0.048;

export interface RoundConfig {
  round: number;
  bossType: EnemyType;
  bossName: string;
  bossAbilityLabel: string;
  bossHp: number;
  power: PlayerPowerSpec;
}

export const PLAYER_POWERS: Record<number, PlayerPowerSpec> = {
  1: {
    id: 'thor_odin',
    round: 1,
    heroName: 'Thor (Odin Force)',
    powerTitle: 'Odin Force Lightning',
    shotName: 'Thunder Bolt',
    shieldName: 'Storm Aegis',
    primaryColor: '#38bdf8',
    secondaryColor: '#facc15',
    trailColor: 'rgba(56, 189, 248, 0.5)',
    baseDamage: 1,
  },
  2: {
    id: 'tony_stark',
    round: 2,
    heroName: 'Iron Man (Mark 85)',
    powerTitle: 'Repulsor Array',
    shotName: 'Pulse Blast',
    shieldName: 'Nano Barrier',
    primaryColor: '#22d3ee',
    secondaryColor: '#ef4444',
    trailColor: 'rgba(34, 211, 238, 0.5)',
    baseDamage: 1,
  },
  3: {
    id: 'captain_marvel',
    round: 3,
    heroName: 'Captain Marvel',
    powerTitle: 'Binary Photon',
    shotName: 'Solar Beam',
    shieldName: 'Solar Absorption',
    primaryColor: '#f59e0b',
    secondaryColor: '#f43f5e',
    trailColor: 'rgba(245, 158, 11, 0.52)',
    baseDamage: 1,
  },
  4: {
    id: 'thanos',
    round: 4,
    heroName: 'Thanos (Infinity)',
    powerTitle: 'Infinity Gauntlet',
    shotName: 'Void Blast',
    shieldName: 'Void Barrier',
    primaryColor: '#c084fc',
    secondaryColor: '#facc15',
    trailColor: 'rgba(192, 132, 252, 0.52)',
    baseDamage: 1,
  },
  5: {
    id: 'sovereign_all',
    round: 5,
    heroName: 'Omni-Gauntlet',
    powerTitle: 'Infinity Convergence',
    shotName: 'Omni Bolt',
    shieldName: 'Omni Aegis',
    primaryColor: '#4ade80',
    secondaryColor: '#facc15',
    trailColor: 'rgba(74, 222, 128, 0.55)',
    baseDamage: 1,
  },
};

export const ROUND_CONFIGS: ReadonlyArray<RoundConfig> = [
  {
    round: 1,
    bossType: 'hulk',
    bossName: 'Hulk',
    bossAbilityLabel: 'Hulk Smash & Stone Throwing',
    bossHp: 9,
    power: PLAYER_POWERS[1],
  },
  {
    round: 2,
    bossType: 'loki',
    bossName: 'Loki',
    bossAbilityLabel: 'Mirror Duplication',
    bossHp: 10,
    power: PLAYER_POWERS[2],
  },
  {
    round: 3,
    bossType: 'strange',
    bossName: 'Doctor Strange',
    bossAbilityLabel: 'Chakra Ring Throwing',
    bossHp: 11,
    power: PLAYER_POWERS[3],
  },
  {
    round: 4,
    bossType: 'scarlet_witch',
    bossName: 'Scarlet Witch',
    bossAbilityLabel: 'Red & Black Chaos Smoke',
    bossHp: 12,
    power: PLAYER_POWERS[4],
  },
  {
    round: 5,
    bossType: 'doctor_doom',
    bossName: 'Doctor Doom',
    bossAbilityLabel: 'Latverian Arcane Storm',
    bossHp: 15,
    power: PLAYER_POWERS[5],
  },
];

export function getRoundConfig(round: number): RoundConfig {
  const safeRound = Math.max(1, Math.round(round));
  const cycleIdx = (safeRound - 1) % MAX_ROUNDS;
  const base = ROUND_CONFIGS[cycleIdx];
  if (safeRound <= MAX_ROUNDS) return base;
  const loopTier = Math.floor((safeRound - 1) / MAX_ROUNDS);
  return {
    ...base,
    round: safeRound,
    bossHp: Math.round(base.bossHp * (1 + loopTier * 0.35)),
  };
}

export function getPowerForRound(round: number): PlayerPowerSpec {
  return getRoundConfig(round).power;
}

export function getPowerForSlot(slot: number): PlayerPowerSpec {
  const safeSlot = Math.max(1, Math.min(MAX_ROUNDS, Math.round(slot)));
  return PLAYER_POWERS[safeSlot];
}

export function getEndlessSpeedScale(round: number): number {
  const safeRound = Math.max(1, Math.round(round));
  if (safeRound <= MAX_ROUNDS) return 1;
  return Math.min(1.85, 1 + Math.floor((safeRound - 1) / MAX_ROUNDS) * 0.16);
}

export function getBossScaledHp(
  baseHp: number,
  round: number,
  difficulty: DifficultyId,
  mode: GameMode
): number {
  const diffMult = DIFFICULTIES[difficulty].hpMult;
  const loopTier = round > MAX_ROUNDS ? Math.floor((round - 1) / MAX_ROUNDS) : 0;
  const endlessMult = loopTier > 0 ? 1 + loopTier * 0.35 : 1;
  const dualMult = mode === 'dual' ? 1.45 : 1;
  return Math.max(1, Math.round(baseHp * diffMult * endlessMult * dualMult));
}
