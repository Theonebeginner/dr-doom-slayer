import {
  computeUnlocks,
  type PersistedProgress,
  type UserSettings,
} from '../types/settings';
import {
  AUTO_PAUSE_MISSING_SEC,
  ERASER_COOLDOWN_SEC,
  ERASER_MAX_HOLD_SEC,
  type HandednessLabel,
} from '../vision/gestureEngine';
import type { WebcamSnapshot } from '../vision/webcamTracker';
import { getPowerForSlot, getRoundConfig, MAX_ROUNDS, type SimulationState } from './rules';
import type { EffectsController } from './effects';
import type { InputController } from './input';
import type {
  GameState,
  HudSnapshot,
  RoundBannerSnapshot,
  RunSummarySnapshot,
} from './types';

export interface HudEngineState {
  gameState: GameState;
  sim: SimulationState;
  progress: PersistedProgress;
  settings: UserSettings;
  usingWebcam: boolean;
  autoPausedReason: string | null;
  runSummary: RunSummarySnapshot | null;
  effects: EffectsController;
  input: InputController;
  webcamSnap?: WebcamSnapshot;
  webglActive?: boolean;
}

export interface HudBuildParams {
  gameState: GameState;
  sim: SimulationState;
  progress: PersistedProgress;
  settings: UserSettings;
  usingWebcam: boolean;
  primaryAimDetected: boolean;
  activeHandSide: HandednessLabel;
  autoPausedReason: string | null;
  runSummary: RunSummarySnapshot | null;
  roundBannerTimer: number;
  webcamSnap?: WebcamSnapshot;
  webglActive?: boolean;
  resumeGraceTimer?: number;
  mouseEraserHeld: boolean;
  mouseEraserTimer: number;
  mouseEraserCooldown: number;
}

export function createRunOutcome(
  progress: PersistedProgress,
  sim: SimulationState,
  victory: boolean,
  reason: string
): { nextProgress: PersistedProgress; summary: RunSummarySnapshot } {
  const bestReactionMs =
    sim.showdown && sim.showdown.roundReactionsMs.length > 0
      ? Math.min(...sim.showdown.roundReactionsMs)
      : null;

  const { next, newlyUnlocked } = computeUnlocks(progress, {
    mode: sim.mode,
    score: sim.score,
    wave: sim.wave,
    showdownWon: sim.mode === 'showdown' && victory,
    doomDefeated: victory && sim.wave >= MAX_ROUNDS,
    bestReactionMs,
  });

  return {
    nextProgress: next,
    summary: {
      mode: sim.mode,
      difficulty: sim.difficulty,
      victory,
      score: Math.round(sim.score),
      bestScore: sim.mode === 'endless' ? next.endlessBestScore : next.highScore,
      wave: sim.wave,
      maxCombo: sim.maxCombo,
      hits: sim.shotsHit,
      shots: sim.shotsFired,
      headshots: sim.headshots,
      deflections: sim.deflections,
      bestReactionMs,
      newlyUnlocked,
      reason,
    },
  };
}

export class HudEmitter {
  private lastHash = '';
  private lastEmitMs = 0;
  private lastDiscreteKey = '';

  constructor(private readonly onHudChange: (snapshot: HudSnapshot) => void) {}

  emitFromEngine(force: boolean, state: HudEngineState): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const { sim } = state;
    const boss = sim.enemies.find((e) => e.isBoss && e.state !== 'ko');
    const discreteKey = `${state.gameState}|${sim.mode}|${sim.wave}|${sim.hp}|${sim.ammo}|${sim.combo}|${Math.round(sim.score)}|${sim.bossQuickDrawWindow > 0 ? 1 : 0}|${sim.pageHazard}|${state.autoPausedReason ?? ''}|${boss ? boss.hp : -1}|${state.effects.roundBannerTimer > 0 ? 1 : 0}`;
    if (!force && discreteKey === this.lastDiscreteKey && now - this.lastEmitMs < 75) {
      return;
    }
    this.lastDiscreteKey = discreteKey;
    this.lastEmitMs = now;
    this.emit(force, {
      gameState: state.gameState,
      sim: state.sim,
      progress: state.progress,
      settings: state.settings,
      usingWebcam: state.usingWebcam,
      primaryAimDetected: state.input.aimPoints[0].detected,
      activeHandSide: state.input.activeHandSide,
      autoPausedReason: state.autoPausedReason,
      runSummary: state.runSummary,
      roundBannerTimer: state.effects.roundBannerTimer,
      webcamSnap: state.webcamSnap,
      webglActive: state.webglActive,
      resumeGraceTimer: state.input.resumeGraceTimer,
      mouseEraserHeld: state.input.mouseEraserHeld,
      mouseEraserTimer: state.input.mouseEraserTimer,
      mouseEraserCooldown: state.input.mouseEraserCooldown,
    });
  }

  emit(force: boolean, params: HudBuildParams): void {
    const { sim, settings, usingWebcam, webcamSnap } = params;
    const boss = sim.enemies.find((e) => e.isBoss && e.state !== 'ko');
    const roundCfg = getRoundConfig(sim.wave);
    const activePower = getPowerForSlot(sim.activePowerSlot);
    const primaryHand = webcamSnap?.primaryHand ?? null;

    const eraserActive = usingWebcam
      ? Boolean(primaryHand?.eraserActive)
      : params.mouseEraserHeld && params.mouseEraserCooldown <= 0;
    const eraserOnCooldown = usingWebcam
      ? Boolean(primaryHand?.eraserOnCooldown)
      : params.mouseEraserCooldown > 0;
    const eraserEnergy = usingWebcam
      ? (primaryHand?.eraserEnergy ?? 1)
      : params.mouseEraserCooldown > 0
        ? 1 - params.mouseEraserCooldown / ERASER_COOLDOWN_SEC
        : Math.max(0, 1 - params.mouseEraserTimer / ERASER_MAX_HOLD_SEC);

    const resumeGraceActive = (params.resumeGraceTimer ?? 0) > 0;
    const handMissingWarning = usingWebcam && !params.primaryAimDetected;
    const handMissingCountdownSec =
      handMissingWarning &&
      !resumeGraceActive &&
      primaryHand &&
      sim.mode !== 'showdown' &&
      sim.bossQuickDrawWindow <= 0
        ? Math.max(0, Math.round((AUTO_PAUSE_MISSING_SEC - primaryHand.missingDuration) * 10) / 10)
        : null;

    const roundBanner: RoundBannerSnapshot | null =
      params.gameState === 'playing' && params.roundBannerTimer > 0
        ? {
            round: sim.wave,
            bossName: roundCfg.bossName,
            heroName: activePower.heroName,
            powerTitle: activePower.powerTitle,
            subtitle: roundCfg.bossAbilityLabel,
            primaryColor: activePower.primaryColor,
          }
        : null;

    const snapshot: HudSnapshot = {
      state: params.gameState,
      mode: sim.mode,
      difficulty: sim.difficulty,
      webglActive: params.webglActive ?? true,
      score: Math.round(sim.score),
      bestScore: Math.max(
        sim.mode === 'endless' ? params.progress.endlessBestScore : params.progress.highScore,
        Math.round(sim.score)
      ),
      combo: sim.combo,
      maxCombo: sim.maxCombo,
      wave: sim.wave,
      maxRounds: sim.mode === 'endless' ? Math.max(MAX_ROUNDS, sim.wave) : MAX_ROUNDS,
      hp: sim.hp,
      maxHp: sim.maxHp,
      ammo: sim.ammo,
      maxAmmo: sim.maxAmmo,
      reloadingAnim: Math.round((sim.reloadAnimTimer / 0.45) * 10) / 10,
      eraserActive,
      eraserEnergy: Math.round(eraserEnergy * 20) / 20,
      eraserOnCooldown,
      slowMoActive: sim.slowMoTimer > 0,
      bossHpRatio: boss ? Math.max(0, Math.round((boss.hp / boss.maxHp) * 50) / 50) : null,
      bossName: boss ? roundCfg.bossName : null,
      bossAbilityLabel: boss ? roundCfg.bossAbilityLabel : null,
      activePower,
      quickDrawPrompt: sim.bossQuickDrawWindow > 0,
      handMissingWarning,
      handMissingCountdownSec,
      gestureState: primaryHand?.gestureState ?? 'None',
      cameraFingerCount: usingWebcam ? primaryHand?.fingerCount ?? 0 : 0,
      autoPausedReason: params.autoPausedReason,
      activeHandSide:
        settings.handPreference === 'left'
          ? 'Left'
          : settings.handPreference === 'right'
            ? 'Right'
            : params.activeHandSide,
      pageHazard: sim.pageHazard,
      penColor: settings.penColor,
      showdown: sim.showdown ? { ...sim.showdown } : null,
      runSummary: params.runSummary,
      roundBanner,
    };

    const hash = JSON.stringify({
      s: snapshot.state, m: snapshot.mode, d: snapshot.difficulty, sc: snapshot.score,
      pw: snapshot.activePower.round,
      c: snapshot.combo, w: snapshot.wave, hp: snapshot.hp, am: snapshot.ammo,
      rl: snapshot.reloadingAnim, ea: snapshot.eraserActive, ee: snapshot.eraserEnergy,
      ec: snapshot.eraserOnCooldown, sm: snapshot.slowMoActive, bh: snapshot.bossHpRatio,
      bn: snapshot.bossName, qd: snapshot.quickDrawPrompt, hm: snapshot.handMissingWarning,
      hmc: snapshot.handMissingCountdownSec, gs: snapshot.gestureState, fc: snapshot.cameraFingerCount, ap: snapshot.autoPausedReason,
      hs: snapshot.activeHandSide, ph: snapshot.pageHazard, pc: snapshot.penColor,
      sd: snapshot.showdown?.phase, sdr: snapshot.showdown?.round,
      sdm: snapshot.showdown?.lastRoundMessage, sdw: snapshot.showdown?.playerWins,
      sdl: snapshot.showdown?.enemyWins, sde: snapshot.showdown ? Math.round(snapshot.showdown.drawElapsedMs / 30) : 0,
      rb: snapshot.roundBanner ? `${snapshot.roundBanner.round}:${snapshot.roundBanner.heroName}` : '',
    });

    if (force || hash !== this.lastHash) {
      this.lastHash = hash;
      this.onHudChange(snapshot);
    }
  }
}
