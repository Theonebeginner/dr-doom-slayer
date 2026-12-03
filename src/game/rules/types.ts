import type { DifficultyId, GameMode } from '../../types/settings';
import type {
  ArcaneSigilMark,
  EnemyEntity,
  EnemyType,
  PageHazardType,
  PlayerPowerSpec,
  ShowdownState,
  SmokeCloudHazard,
} from '../types';

export interface RoundConfig {
  round: number;
  bossType: 'hulk' | 'loki' | 'strange' | 'scarlet_witch' | 'doctor_doom';
  bossName: string;
  bossAbilityLabel: string;
  bossHp: number;
  power: PlayerPowerSpec;
}

export interface ShotResolution {
  hit: boolean;
  enemyId: number | null;
  enemyType: EnemyType | null;
  headshot: boolean;
  critical: boolean;
  killed: boolean;
  scoreDelta: number;
  comboDelta: number;
  spawnedEntities: EnemyEntity[];
  hitX: number;
  hitY: number;
  inSmokeCloud: boolean;
}

export interface SimulationEvents {
  shotFired: boolean;
  dryClick: boolean;
  hit: boolean;
  headshot: boolean;
  reloaded: boolean;
  shieldBlocked: boolean;
  projectileDeflected: boolean;
  abilityTriggered: string | null;
  smokeCloak: boolean;
  thunderBell: boolean;
  roundAdvanced: boolean;
  playerHurt: boolean;
  bossDefeated: boolean;
  victory: boolean;
}

export interface SimulationStepInput {
  aimPoints: Array<{ x: number; y: number }>;
  eraserActive: boolean;
  eraserX: number;
  eraserY: number;
  handHolstered: boolean;
}

export interface SimulationState {
  mode: GameMode;
  difficulty: DifficultyId;
  score: number;
  combo: number;
  maxCombo: number;
  /** Current round (1..5 in Gauntlet/Duel, or 1+ in Endless) */
  wave: number;
  /** Selected player power slot (1..5), controlled by camera finger counts. */
  activePowerSlot: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloadAnimTimer: number;
  hitStopTimer: number;
  slowMoTimer: number;
  roundTransitionProgress: number;
  roundTransitionActive: boolean;
  pageHazard: PageHazardType;
  smokeClouds: SmokeCloudHazard[];
  arcaneMarks: ArcaneSigilMark[];
  enemies: EnemyEntity[];
  nextEntityId: number;
  shotsFired: number;
  shotsHit: number;
  headshots: number;
  deflections: number;
  elapsedSec: number;
  defeatDelayTimer: number;
  pendingDefeat: boolean;
  pendingVictory: boolean;
  showdown: ShowdownState | null;
  bossQuickDrawWindow: number;
}
