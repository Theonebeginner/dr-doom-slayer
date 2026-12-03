import { DIFFICULTIES, type DifficultyId, type GameMode } from '../../types/settings';
import type { ShowdownState } from '../types';
import { getRoundConfig, MAX_HP, MAX_ROUNDS } from './config';
import { spawnRoundEncounter, spawnShowdownBoss } from './enemies';
import type { SimulationState } from './types';

export type { SimulationState };

export function createInitialSimulation(
  mode: GameMode,
  difficulty: DifficultyId = 'normal'
): SimulationState {
  const diff = DIFFICULTIES[difficulty];
  const state: SimulationState = {
    mode,
    difficulty,
    score: 0,
    combo: 1,
    maxCombo: 1,
    wave: 1,
    activePowerSlot: 1,
    hp: MAX_HP,
    maxHp: MAX_HP,
    ammo: diff.ammoMax,
    maxAmmo: diff.ammoMax,
    reloadAnimTimer: 0,
    hitStopTimer: 0,
    slowMoTimer: 0,
    roundTransitionProgress: 0,
    roundTransitionActive: false,
    pageHazard: 'none',
    smokeClouds: [],
    arcaneMarks: [],
    enemies: [],
    nextEntityId: 1,
    shotsFired: 0,
    shotsHit: 0,
    headshots: 0,
    deflections: 0,
    elapsedSec: 0,
    defeatDelayTimer: 0,
    pendingDefeat: false,
    pendingVictory: false,
    showdown: mode === 'showdown' ? createShowdownState(1, difficulty) : null,
    bossQuickDrawWindow: 0,
  };

  if (mode !== 'showdown') {
    spawnRoundEncounter(state, 1);
  } else {
    spawnShowdownBoss(state, 1);
  }
  return state;
}

export function createShowdownState(
  round: number,
  difficulty: DifficultyId = 'normal'
): ShowdownState {
  const cfg = getRoundConfig(round);
  const windowMult = DIFFICULTIES[difficulty].telegraphWindowMult;
  return {
    round,
    maxRounds: MAX_ROUNDS,
    phase: 'holster',
    phaseTimer: 0,
    waitDuration: 1.5 + ((round * 0.43) % 1.4),
    drawElapsedMs: 0,
    enemyDrawMs: Math.max(380, Math.round((960 - (round - 1) * 95) * windowMult)),
    playerWins: 0,
    enemyWins: 0,
    roundReactionsMs: [],
    lastRoundMessage: `Round ${round}: ${cfg.bossName} — Drop hand (or hold Q) to holster`,
    foulWarning: null,
  };
}
