import type { DifficultyId, GameMode, PenColorId } from '../types/settings';
import type { GestureState, HandednessLabel, Landmark3D } from '../vision/gestureEngine';

export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type PlayerPowerId =
  | 'thor_odin'
  | 'tony_stark'
  | 'captain_marvel'
  | 'thanos'
  | 'sovereign_all';

export interface PlayerPowerSpec {
  id: PlayerPowerId;
  round: number;
  heroName: string;
  powerTitle: string;
  shotName: string;
  shieldName: string;
  primaryColor: string;
  secondaryColor: string;
  trailColor: string;
  baseDamage: number;
}

export type EnemyType =
  | 'hulk'
  | 'stone'
  | 'loki'
  | 'loki_clone'
  | 'strange'
  | 'chakra'
  | 'scarlet_witch'
  | 'chaos_orb'
  | 'doctor_doom'
  | 'doom_orb';

export type PageHazardType = 'none' | 'seismic_shock' | 'chaos_smoke' | 'arcane_sigils';

export interface EnemyEntity {
  id: number;
  type: EnemyType;
  /** True for the round's primary doom boss */
  isBoss: boolean;
  /** Normalized world space 0..1 */
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  baseY: number;
  radius: number; // normalized radius relative to min(w,h)
  hp: number;
  maxHp: number;
  age: number;
  phase: number;
  /** State machine */
  state: 'entering' | 'active' | 'telegraph' | 'deflected' | 'ko';
  stateTimer: number;
  /** 0..1 telegraph charge before unleashing attack */
  telegraphProgress: number;
  /** Has an attack token from crowd pool */
  hasAttackToken: boolean;
  /** Hit flash countdown (seconds) */
  hitFlash: number;
  /** KO topple/dissolve timer */
  koTimer: number;
  koVelX: number;
  koVelY: number;
  /** Approach depth scale (0.4 -> 1.45 for thrown boulders, chakra rings, orbs) */
  scale: number;
  /** Opacity 0.14..1 (Hex red-black smoke cloak / Loki shimmer) */
  alpha: number;
  /** Facing / patrol side */
  side: 'left' | 'right';
  /** Special ability cooldown (Boulder Throw, Duplication, Sigil Ring Throw, Chaos Smoke, Arcane Bolt) */
  abilityTimer: number;
  /** Secondary boss timer (Hulk Smash / Doctor Doom Quick-Draw Citadel Bell) */
  bossBellCooldown: number;
  /** Active named ability cue currently telegraphing (e.g. 'HULK SMASH!') */
  activeAbilityTag: string | null;
}

export interface ArcaneSigilMark {
  id: number;
  x: number;
  y: number;
  size: number;
  progress: number; // 0..1 drawing animation
  life: number;
  maxLife: number;
  color: string;
}

export interface SmokeCloudHazard {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  phase: number;
}

export interface BeamTracer {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  secondaryColor: string;
  life: number;
  maxLife: number;
  style: PlayerPowerId;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'ink' | 'spark' | 'smoke' | 'hit-sparks' | 'paper' | 'eraser' | 'chalk';
  rot: number;
  vrot: number;
}

export interface AimPoint {
  x: number;
  y: number;
  detected: boolean;
  predicted: boolean;
  recoil: number;
  trail: Array<{ x: number; y: number }>;
  shadowLandmarks: Landmark3D[] | null;
}

export interface ShowdownState {
  round: number; // 1..5
  maxRounds: number;
  phase: 'holster' | 'waiting' | 'draw' | 'resolved';
  phaseTimer: number;
  waitDuration: number;
  drawElapsedMs: number;
  enemyDrawMs: number;
  playerWins: number;
  enemyWins: number;
  roundReactionsMs: number[];
  lastRoundMessage: string;
  foulWarning: string | null;
}

export interface RunSummarySnapshot {
  mode: GameMode;
  difficulty: DifficultyId;
  victory: boolean;
  score: number;
  bestScore: number;
  wave: number;
  maxCombo: number;
  hits: number;
  shots: number;
  headshots: number;
  deflections: number;
  bestReactionMs: number | null;
  newlyUnlocked: string[];
  reason: string;
}

export type HitMarkerKind = 'hit' | 'crit' | 'deflect';

export interface HitMarkerState {
  x: number;
  y: number;
  kind: HitMarkerKind;
  timer: number;
  maxTimer: number;
  color: string;
}

export interface RoundBannerSnapshot {
  round: number;
  bossName: string;
  heroName: string;
  powerTitle: string;
  subtitle: string;
  primaryColor: string;
}

export interface HudSnapshot {
  state: GameState;
  mode: GameMode;
  difficulty: DifficultyId;
  webglActive: boolean;
  score: number;
  bestScore: number;
  combo: number;
  maxCombo: number;
  wave: number;
  maxRounds: number;
  hp: number;
  maxHp: number;
  ammo: number;
  maxAmmo: number;
  reloadingAnim: number; // 0..1
  eraserActive: boolean;
  eraserEnergy: number; // 0..1
  eraserOnCooldown: boolean;
  slowMoActive: boolean;
  bossHpRatio: number | null;
  bossName: string | null;
  bossAbilityLabel: string | null;
  activePower: PlayerPowerSpec;
  quickDrawPrompt: boolean;
  handMissingWarning: boolean;
  handMissingCountdownSec: number | null;
  gestureState: GestureState;
  cameraFingerCount?: number;
  autoPausedReason: string | null;
  activeHandSide: HandednessLabel;
  pageHazard: PageHazardType;
  penColor: PenColorId;
  showdown: ShowdownState | null;
  runSummary: RunSummarySnapshot | null;
  roundBanner: RoundBannerSnapshot | null;
}
