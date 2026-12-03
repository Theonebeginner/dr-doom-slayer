/**
 * Game rules barrel module.
 *
 * Re-exports all simulation logic split into single-responsibility modules:
 *   config.ts   — constants, round configs, hero powers
 *   types.ts    — shared type interfaces (ShotResolution, SimulationEvents, SimulationState, etc.)
 *   state.ts    — factory functions (createInitialSimulation, createShowdownState)
 *   enemies.ts  — enemy spawning, hazards, deflectable projectiles
 *   combat.ts   — shot resolution, shield deflection, damage
 *   bossAi.ts   — per-boss behavior state machines
 *   step.ts     — stepSimulation, showdown state machine
 */

// Config
export {
  MAX_AMMO,
  MAX_HP,
  MAX_ROUNDS,
  MAX_CONCURRENT_ATTACK_TOKENS,
  QUICK_DRAW_SLOWMO_SEC,
  HIT_STOP_LIGHT_SEC,
  HIT_STOP_HEAVY_SEC,
  type RoundConfig,
  PLAYER_POWERS,
  ROUND_CONFIGS,
  getRoundConfig,
  getPowerForRound,
  getPowerForSlot,
  getEndlessSpeedScale,
  getBossScaledHp,
} from './config';

// Types
export {
  type ShotResolution,
  type SimulationEvents,
  type SimulationStepInput,
  type SimulationState,
} from './types';

// State (factory functions only)
export {
  createInitialSimulation,
  createShowdownState,
} from './state';

// Enemies
export {
  spawnRoundEncounter,
  createSmokeCloud,
  spawnEnemy,
  spawnLokiDuplicates,
  spawnShowdownBoss,
  isPointInSmokeCloud,
  isDeflectableProjectile,
} from './enemies';

// Combat
export {
  resolveShot,
  triggerReload,
  triggerQuickDrawSlowMo,
  applyHeroShieldDeflection,
  damagePlayer,
} from './combat';

// Boss AI
export {
  stepActiveEntity,
} from './bossAi';

// Step
export {
  type SimulationInput,
  emptyEvents,
  stepSimulation,
} from './step';
