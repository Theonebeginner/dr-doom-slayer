import type { GameMode, PersistedProgress, UserSettings } from '../types/settings';
import { WebcamHandTracker, type TrackerStatus, type WebcamSnapshot } from '../vision/webcamTracker';
import { GameAudio } from './audio';
import { EffectsController } from './effects';
import {
  executeShotAction,
  getFinishReason,
  performQuickDraw,
  performReloadAction,
  spawnRoundStartCallouts,
  stepEngineSimulationFrame,
} from './feedback';
import { createRunOutcome, HudEmitter } from './hud';
import { InputController } from './input';
import { FrameLoop } from './loop';
import { ParticlePool } from './particles';
import { createInitialSimulation, MAX_ROUNDS, PLAYER_POWERS, spawnRoundEncounter, type SimulationState } from './rules';
import type { GameState, HudSnapshot, RunSummarySnapshot } from './types';
import { ViewportRenderer } from './viewport';
import { JuiceBridge } from './juiceBridge';

export interface EngineCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onProgressUpdate: (next: PersistedProgress) => void;
  onWebcamUpdate?: (snap: WebcamSnapshot) => void;
}

export class RoughCopyEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly viewport: ViewportRenderer;
  private readonly audio = new GameAudio();
  private readonly webcam = new WebcamHandTracker();
  private readonly particles = new ParticlePool();
  private readonly effects = new EffectsController();
  private readonly hudEmitter: HudEmitter;
  private readonly input: InputController;
  private readonly loop: FrameLoop;
  private readonly callbacks: EngineCallbacks;

  private readonly juice: JuiceBridge;

  private settings: UserSettings;
  private progress: PersistedProgress;
  private gameState: GameState = 'title';
  private sim: SimulationState = createInitialSimulation('backbench');
  private runSummary: RunSummarySnapshot | null = null;
  private autoPausedReason: string | null = null;
  private latestWebcamSnap: WebcamSnapshot | null = null;
  private staticFrameDrawn = false;
  private modalOpen = false;

  constructor(
    canvas: HTMLCanvasElement,
    settings: UserSettings,
    progress: PersistedProgress,
    callbacks: EngineCallbacks,
    webglMount?: HTMLElement | null
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not initialize 2D canvas context');
    this.viewport = new ViewportRenderer(canvas, ctx, webglMount);
    this.settings = { ...settings };
    this.progress = { ...progress };
    this.callbacks = callbacks;
    this.hudEmitter = new HudEmitter(callbacks.onHudChange);

    this.input = new InputController(canvas, {
      getGameState: () => this.gameState,
      getMode: () => this.sim.mode,
      getSettings: () => this.settings,
      isUsingWebcam: () => this.settings.inputMode === 'webcam' && this.webcam.getStatus() === 'ready',
      isModalOpen: () => this.modalOpen,
      isQuickDrawWindowActive: () => this.sim.bossQuickDrawWindow > 0,
      getPageBounds: () => this.viewport.getPageBounds(),
      onUnlockAudio: () => this.audio.unlockAndStart(),
      onFire: (handIdx, x, y) => this.handleFire(handIdx, x, y),
      onPowerSelect: (slot) => this.handlePowerSelect(slot),
      onReload: () => this.handleReload(),
      onQuickDraw: (src) => performQuickDraw(src, this.sim, this.audio, this.effects),
      onPause: (reason) => this.pauseRun(reason ?? null),
      onResume: () => this.resumeRun(),
      onResize: () => {
        if (this.viewport.resize()) this.staticFrameDrawn = false;
        this.juice.resize(this.canvas.width, this.canvas.height);
      },
    });

    this.loop = new FrameLoop({
      onFrame: (dt) => this.handleLoopFrame(dt),
      shouldUseSoftwarePacing: () => this.viewport.isSoftwareGl,
      scheduleSoftwareFrame: (cb) => this.viewport.scheduleSoftwareFrame(cb),
    });

    this.audio.applySettings(settings);
    this.juice = new JuiceBridge(ctx, canvas.width, canvas.height, this.audio, this.effects, settings);

    this.input.bind();
    this.viewport.resize();
    this.commitState(this.gameState);
    this.loop.start();
  }

  setModalOpen(open: boolean): void { this.modalOpen = open; if (open) this.input.clearTransientInputs(); }
  getWebcamTracker(): WebcamHandTracker { return this.webcam; }
  getWebcamStatus(): TrackerStatus { return this.webcam.getStatus(); }
  getWebcamStream(): MediaStream | null { return this.webcam.getStream(); }
  getWebcamSnapshot(): WebcamSnapshot | null { return this.webcam.getLatestSnapshot(); }

  updateSettings(next: UserSettings): void {
    const prevMode = this.settings.inputMode;
    this.settings = { ...next };
    this.audio.applySettings(next);
    this.juice.applySettings(next);
    this.syncWebcamOptions(this.sim.mode === 'dual' ? 2 : 1);
    if (next.handPreference === 'left') this.input.activeHandSide = 'Left';
    if (next.handPreference === 'right') this.input.activeHandSide = 'Right';
    if (prevMode === 'webcam' && next.inputMode === 'mouse') this.webcam.stop();
    this.emitHud(true);
  }

  updateProgress(next: PersistedProgress): void {
    this.progress = { ...next };
    this.emitHud(true);
  }

  async enableWebcam(dualHands = false): Promise<boolean> {
    const maxHands = dualHands ? 2 : 1;
    const ok = await this.webcam.start(maxHands);
    this.syncWebcamOptions(maxHands);
    return ok;
  }

  stopWebcam(): void { this.webcam.stop(); }
  playLaunchSfx(): void { this.audio.playLaunch(); }

  startRun(mode: GameMode, startRound = 1): void {
    const clampedRound = mode === 'endless' ? Math.max(1, Math.round(startRound)) : Math.max(1, Math.min(MAX_ROUNDS, Math.round(startRound)));
    this.audio.unlockAndStart();
    this.sim = createInitialSimulation(mode, this.settings.difficulty);
    if (mode !== 'showdown' && clampedRound > 1) {
      this.sim.wave = clampedRound;
      spawnRoundEncounter(this.sim, clampedRound);
    }
    this.sim.activePowerSlot = ((clampedRound - 1) % MAX_ROUNDS) + 1;

    this.runSummary = null;
    this.autoPausedReason = null;
    this.effects.reset(true);
    this.effects.startRoundBanner(2.8);
    this.particles.reset();
    this.audio.clearTelegraphCache();
    this.input.resetForRun(mode);
    this.webcam.resetPresenceTimers();
    this.syncWebcamOptions(mode === 'dual' ? 2 : 1, mode === 'showdown');

    this.focusCanvas();
    this.audio.syncMusicContext('playing', clampedRound, false, this.sim.showdown?.phase === 'waiting');
    this.juice.ensureSpatialAudio();
    spawnRoundStartCallouts(clampedRound, this.effects);
    this.commitState('playing');
  }

  pauseRun(reason: string | null = null): void {
    if (this.gameState !== 'playing') return;
    this.audio.syncMusicContext('paused', this.sim.wave);
    this.staticFrameDrawn = false;
    this.autoPausedReason = reason;
    this.input.clearTransientInputs();
    this.commitState('paused');
  }

  resumeRun(): void {
    if (this.gameState !== 'paused') return;
    this.autoPausedReason = null;
    this.input.clearTransientInputs();
    this.input.resumeGraceTimer = 2.0;
    this.webcam.resetPresenceTimers();
    this.audio.unlockAndStart();
    this.juice.ensureSpatialAudio();
    this.audio.syncMusicContext('playing', this.sim.wave, this.sim.slowMoTimer > 0, this.sim.showdown?.phase === 'waiting');
    this.focusCanvas();
    this.commitState('playing');
  }

  returnToTitle(): void {
    this.audio.syncMusicContext('title', 1);
    this.effects.reset(true);
    this.audio.clearTelegraphCache();
    this.autoPausedReason = null;
    this.runSummary = null;
    this.webcam.resetPresenceTimers();
    this.input.clearTransientInputs();
    this.commitState('title');
  }

  restartRun(): void {
    this.startRun(this.sim.mode);
  }

  destroy(): void {
    this.loop.stop();
    this.viewport.dispose();
    this.audio.destroy();
    this.juice.destroy();
    this.webcam.stop();
    this.input.destroy();
  }

  private handleFire(handIdx: number, x: number, y: number): void {
    const res = executeShotAction(handIdx, x, y, this.sim, this.settings, this.input, this.audio, this.effects, this.particles, this.juice.getImpact());
    if (res) this.emitHud(true);
  }

  private handleReload(): void {
    performReloadAction(this.sim, this.input, this.audio, this.effects);
    this.emitHud(true);
  }

  private handlePowerSelect(slot: number): void {
    if (this.gameState !== 'playing' || slot < 1 || slot > MAX_ROUNDS) return;
    if (this.sim.activePowerSlot === slot) return;
    this.sim.activePowerSlot = slot;
    const power = PLAYER_POWERS[slot];
    this.effects.spawnCallout(0.5, 0.31, `POWER ${slot} // ${power.heroName}`, power.primaryColor, 1.05);
    this.emitHud(true);
  }

  private finishRun(victory: boolean): void {
    const outcome = createRunOutcome(this.progress, this.sim, victory, getFinishReason(this.sim, victory));
    this.progress = outcome.nextProgress;
    this.runSummary = outcome.summary;
    this.callbacks.onProgressUpdate(outcome.nextProgress);
    if (victory) this.audio.playVictoryFanfare();
    else this.audio.playGameOver();

    this.audio.syncMusicContext('gameover', this.sim.wave);
    this.effects.roundBannerTimer = 0;
    this.staticFrameDrawn = false;
    this.input.clearTransientInputs();
    this.commitState('gameover');
  }

  private commitState(state: GameState): void {
    this.gameState = state;
    if (typeof document !== 'undefined') document.body.dataset.state = state;
    this.emitHud(true);
  }

  private update(dt: number): void {
    const webcamSnap = this.webcam.poll();
    this.latestWebcamSnap = webcamSnap;
    if (this.callbacks.onWebcamUpdate && webcamSnap.status !== 'idle') {
      this.callbacks.onWebcamUpdate(webcamSnap);
    }

    this.effects.update(dt);
    this.particles.update(dt);
    this.audio.syncMusicContext(this.gameState, this.sim.wave, this.sim.slowMoTimer > 0, this.sim.showdown?.phase === 'waiting');

    if (this.gameState !== 'playing') {
      if (this.gameState === 'paused') this.input.checkPausedAutoResume(dt, this.autoPausedReason, webcamSnap);
      else this.input.autoResumeHandTimer = 0;
      return;
    }

    const frameInput = this.input.resolveFrameInput(dt, webcamSnap);
    if (!frameInput) return;

    const aim = this.input.aimPoints[0];
    this.juice.updateListener(aim?.x, aim?.y);

    const status = stepEngineSimulationFrame(dt, this.sim, this.input, frameInput, this.audio, this.effects, this.particles, this.juice.getImpact());
    if (status === 'victory') { this.finishRun(true); return; }
    if (status === 'defeat') { this.finishRun(false); return; }
    this.emitHud(false, webcamSnap);
  }

  private handleLoopFrame(dt: number): void {
    this.update(dt);
    if (this.gameState === 'paused' || this.gameState === 'gameover') {
      if (!this.staticFrameDrawn) {
        this.draw(dt);
        this.staticFrameDrawn = true;
      }
      return;
    }
    this.staticFrameDrawn = false;
    this.draw(dt);
  }

  private draw(dt: number): void {
    this.viewport.draw(dt, this.loop.elapsedSec, this.gameState, this.sim, this.settings.penColor, this.input, this.effects, this.particles, this.latestWebcamSnap);
    this.juice.renderPostProcess(dt);
  }

  private emitHud(force: boolean, webcamSnap?: WebcamSnapshot): void {
    const usingWebcam = this.settings.inputMode === 'webcam' && this.webcam.getStatus() === 'ready';
    this.hudEmitter.emitFromEngine(force, {
      gameState: this.gameState, sim: this.sim, progress: this.progress, settings: this.settings, usingWebcam,
      autoPausedReason: this.autoPausedReason, runSummary: this.runSummary, effects: this.effects,
      input: this.input, webcamSnap, webglActive: this.viewport.has3dScene,
    });
  }
  private syncWebcamOptions(maxHands: number, allowQuickDraw?: boolean): void {
    const { sensitivity, mirrorWebcam, oneEuroMinCutoff, oneEuroBeta, gestureDebounceFrames } = this.settings;
    this.webcam.setOptions({ maxHands, sensitivity, mirrorWebcam, oneEuroMinCutoff, oneEuroBeta, gestureDebounceFrames, ...(allowQuickDraw !== undefined ? { allowQuickDraw } : {}) });
  }
  private focusCanvas(): void { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); this.canvas.focus(); }
}
