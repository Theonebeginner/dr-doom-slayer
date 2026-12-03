import type { GameState } from '../game/types';
import { COMBAT_BASS_ROOTS, COMBAT_SCALE_NOTES, ROUND_BPMS, type SampleId } from './assetManifest';

export interface MusicState {
  gameState: GameState;
  wave: number;
  slowMo: boolean;
  isShowdownWaiting: boolean;
}

export class MusicSequencer {
  private stormSource: AudioBufferSourceNode | null = null;
  private stormGain: GainNode | null = null;
  private titleSource: AudioBufferSourceNode | null = null;
  private titleGain: GainNode | null = null;
  private battleSource: AudioBufferSourceNode | null = null;
  private battleGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicTimerId: number | null = null;
  private nextBeatTime = 0;
  private stepIdx = 0;

  state: MusicState = {
    gameState: 'title',
    wave: 1,
    slowMo: false,
    isShowdownWaiting: false,
  };

  constructor(
    private readonly getCtx: () => AudioContext | null,
    private readonly getMusicGain: () => GainNode | null,
    private readonly getNoiseBuffer: () => AudioBuffer | null,
    private readonly getSample: (id: SampleId) => AudioBuffer | undefined,
    private readonly isAudioActive: () => boolean
  ) {}

  setContext(
    gameState: GameState,
    wave: number,
    slowMo = false,
    isShowdownWaiting = false
  ): void {
    this.state = { gameState, wave, slowMo, isShowdownWaiting };
    const ctx = this.getCtx();
    const musicGain = this.getMusicGain();
    if (!ctx || !this.isAudioActive()) return;

    this.startStormLoop();
    this.startMusicLoops();

    const now = ctx.currentTime;
    if (this.stormGain) {
      const target = gameState === 'playing' ? (slowMo ? 0.12 : 0.24) : 0.16;
      this.stormGain.gain.setTargetAtTime(target, now, 0.28);
    }

    const inCombat = gameState === 'playing' && !isShowdownWaiting;
    if (this.titleGain) {
      const titleLevel = gameState === 'title' ? 0.65 : gameState === 'paused' ? 0.34 : 0.0;
      this.titleGain.gain.setTargetAtTime(titleLevel, now, 0.35);
    }
    if (this.battleGain && this.battleSource) {
      const battleLevel = inCombat ? 0.72 : isShowdownWaiting ? 0.26 : 0.0;
      this.battleGain.gain.setTargetAtTime(battleLevel, now, 0.32);
      const waveRate = 0.96 + Math.min(5, Math.max(1, wave)) * 0.018;
      this.battleSource.playbackRate.setTargetAtTime(slowMo ? 0.84 : waveRate, now, 0.18);
    }
    if (this.musicFilter) {
      const cutoff = slowMo ? 680 : isShowdownWaiting ? 1400 : 18000;
      this.musicFilter.frequency.setTargetAtTime(cutoff, now, 0.16);
    }
    if (musicGain) {
      const targetGain =
        gameState === 'paused' || gameState === 'gameover'
          ? 0.18
          : isShowdownWaiting
            ? 0.22
            : gameState === 'playing'
              ? 0.42
              : 0.32;
      musicGain.gain.setTargetAtTime(targetGain, now, 0.2);
    }
  }

  private ensureFilterChain(): AudioNode | null {
    const ctx = this.getCtx();
    const musicGain = this.getMusicGain();
    if (!ctx || !musicGain) return null;
    if (!this.musicFilter) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(18000, ctx.currentTime);
      f.connect(musicGain);
      this.musicFilter = f;
    }
    return this.musicFilter;
  }

  startMusicLoops(): void {
    const ctx = this.getCtx();
    const out = this.ensureFilterChain();
    if (!ctx || !out || !this.isAudioActive()) return;
    if (!this.titleSource) {
      const tBuf = this.getSample('music_title');
      if (tBuf) {
        const s = ctx.createBufferSource();
        s.buffer = tBuf;
        s.loop = true;
        const g = ctx.createGain();
        g.gain.setValueAtTime(this.state.gameState === 'title' ? 0.65 : 0.0, ctx.currentTime);
        s.connect(g);
        g.connect(out);
        s.start();
        this.titleSource = s;
        this.titleGain = g;
      }
    }
    if (!this.battleSource) {
      const bBuf = this.getSample('music_battle');
      if (bBuf) {
        const s = ctx.createBufferSource();
        s.buffer = bBuf;
        s.loop = true;
        const g = ctx.createGain();
        g.gain.setValueAtTime(this.state.gameState === 'playing' ? 0.72 : 0.0, ctx.currentTime);
        s.connect(g);
        g.connect(out);
        s.start();
        this.battleSource = s;
        this.battleGain = g;
      }
    }
  }

  startStormLoop(): void {
    const ctx = this.getCtx();
    const musicGain = this.getMusicGain();
    const buf = this.getSample('citadel_storm');
    if (!ctx || !musicGain || this.stormSource || !buf) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.state.gameState === 'playing' ? 0.24 : 0.16, ctx.currentTime);
      src.connect(g);
      g.connect(musicGain);
      src.start();
      this.stormSource = src;
      this.stormGain = g;
    } catch {
      // Ignore Web Audio start failure
    }
  }

  stopStormLoop(): void {
    for (const src of [this.stormSource, this.titleSource, this.battleSource]) {
      if (!src) continue;
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already stopped
      }
    }
    for (const g of [this.stormGain, this.titleGain, this.battleGain]) {
      g?.disconnect();
    }
    this.stormSource = null;
    this.stormGain = null;
    this.titleSource = null;
    this.titleGain = null;
    this.battleSource = null;
    this.battleGain = null;
  }

  ensureScheduler(): void {
    const ctx = this.getCtx();
    if (this.musicTimerId !== null || !ctx || typeof window === 'undefined') return;
    this.nextBeatTime = ctx.currentTime + 0.05;
    this.musicTimerId = window.setInterval(() => {
      const activeCtx = this.getCtx();
      if (!activeCtx || !this.isAudioActive() || activeCtx.state !== 'running') return;
      // Skip synthetic groove once real streamed music stems are playing cleanly
      if (this.titleSource && this.battleSource) return;
      const lookahead = activeCtx.currentTime + 0.14;
      while (this.nextBeatTime < lookahead) {
        this.scheduleStep(this.stepIdx, this.nextBeatTime);
        const bpm = this.getActiveBpm();
        this.nextBeatTime += 60 / bpm / 4;
        this.stepIdx = (this.stepIdx + 1) % 32;
      }
    }, 55);
  }

  destroy(): void {
    if (this.musicTimerId !== null) {
      clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    this.stopStormLoop();
    this.musicFilter?.disconnect();
    this.musicFilter = null;
  }

  private getActiveBpm(): number {
    if (this.state.gameState !== 'playing') return 82;
    if (this.state.slowMo) return 72;
    return ROUND_BPMS[Math.max(0, Math.min(4, this.state.wave - 1))] ?? 116;
  }

  private scheduleStep(step: number, t: number): void {
    const ctx = this.getCtx();
    const musicGain = this.getMusicGain();
    if (!ctx || !musicGain) return;
    const { gameState, wave, slowMo, isShowdownWaiting } = this.state;
    if (isShowdownWaiting) {
      if (step % 8 === 0) this.triggerFallbackPulse(t, 52, 0.24, 0.14);
      return;
    }
    if (gameState !== 'playing') {
      if (step % 16 === 0) this.triggerFallbackPulse(t, 73.42, 0.1, 0.8);
      return;
    }
    const barIdx = Math.floor(step / 8) % 4;
    const bassFreq = COMBAT_BASS_ROOTS[(barIdx + Math.max(0, wave - 1)) % COMBAT_BASS_ROOTS.length];
    if (step % 4 === 0) this.triggerFallbackPulse(t, slowMo ? 44 : 58, 0.22, 0.12);
    if (!slowMo && step % 4 === 2) {
      const noteFreq = COMBAT_SCALE_NOTES[(step + wave) % COMBAT_SCALE_NOTES.length];
      this.triggerFallbackPulse(t, Math.max(bassFreq, noteFreq * 0.5), 0.08, 0.14);
    }
  }

  private triggerFallbackPulse(t: number, freq: number, vol: number, dur: number): void {
    const ctx = this.getCtx();
    const out = this.getMusicGain();
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
}
