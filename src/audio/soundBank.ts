import type { GameState } from '../game/types';
import {
  resolveSampleUrl,
  SAMPLE_IDS,
  type SampleId,
} from './assetManifest';
import { MusicSequencer } from './musicSequencer';

export class SoundBank {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private readonly samples = new Map<SampleId, AudioBuffer>();
  private loadingStarted = false;
  private duckGain: GainNode | null = null;
  muted = false;
  musicEnabled = true;

  readonly sequencer = new MusicSequencer(
    () => this.ctx,
    () => this.musicGain,
    () => this.noiseBuffer,
    (id) => this.samples.get(id),
    () => !this.muted && this.musicEnabled
  );

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.92, this.ctx.currentTime, 0.04);
    }
    if (muted) this.sequencer.stopStormLoop();
    else if (this.ctx && this.musicEnabled) {
      this.sequencer.startStormLoop();
      this.sequencer.startMusicLoops();
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.38 : 0, this.ctx.currentTime, 0.08);
    }
    if (!enabled) this.sequencer.stopStormLoop();
    else if (!this.muted && this.ctx) {
      this.sequencer.startStormLoop();
      this.sequencer.startMusicLoops();
    }
  }

  setMusicContext(gameState: GameState, wave: number, slowMo = false, isShowdownWaiting = false): void {
    this.sequencer.setContext(gameState, wave, slowMo, isShowdownWaiting);
  }

  unlockAndStart(): void {
    if (!this.ensureContext()) return;
    if (!this.muted && this.musicEnabled) {
      this.sequencer.startStormLoop();
      this.sequencer.startMusicLoops();
      this.sequencer.ensureScheduler();
    }
  }

  destroy(): void {
    this.sequencer.destroy();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(4.5, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.004, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.16, this.ctx.currentTime);

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.92, this.ctx.currentTime);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(0.95, this.ctx.currentTime);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.setValueAtTime(this.musicEnabled ? 0.24 : 0, this.ctx.currentTime);
        this.duckGain = this.ctx.createGain();
        this.duckGain.gain.setValueAtTime(1.0, this.ctx.currentTime);

        this.sfxGain.connect(this.compressor);
        this.musicGain.connect(this.duckGain);
        this.duckGain.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
      if (!this.noiseBuffer && this.ctx) {
        const len = Math.max(1, Math.floor(this.ctx.sampleRate * 1.4));
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuffer = buf;
      }
      if (!this.loadingStarted) {
        this.loadingStarted = true;
        void this.preloadAllSamples();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private async preloadAllSamples(): Promise<void> {
    if (!this.ctx) return;
    await Promise.all(
      SAMPLE_IDS.map(async (id) => {
        try {
          const res = await fetch(resolveSampleUrl(id));
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.samples.set(id, decoded);
          if ((id === 'citadel_storm' || id === 'music_title' || id === 'music_battle') && !this.muted && this.musicEnabled) {
            this.sequencer.startStormLoop();
            this.sequencer.startMusicLoops();
          }
        } catch {
          // Graceful fallback to procedural Web Audio synthesis
        }
      })
    );
  }

  duckMusic(level = 0.42, holdSec = 0.14): void {
    if (!this.ctx || !this.duckGain || this.muted || !this.musicEnabled) return;
    const now = this.ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(now);
    this.duckGain.gain.setTargetAtTime(Math.max(0.15, Math.min(1, level)), now, 0.015);
    this.duckGain.gain.setTargetAtTime(1.0, now + holdSec, 0.18);
  }

  playSample(
    id: SampleId,
    opts: { volume?: number; rate?: number; pan?: number; filterHz?: number; filterType?: BiquadFilterType } = {}
  ): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return false;
    const buf = this.samples.get(id);
    if (!buf) return false;
    if ((opts.volume ?? 0.7) >= 0.6) {
      this.duckMusic(0.48, 0.12);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.setValueAtTime(opts.rate ?? 1, ctx.currentTime);
    let tail: AudioNode = src;
    if (opts.filterHz) {
      const f = ctx.createBiquadFilter();
      f.type = opts.filterType ?? 'lowpass';
      f.frequency.setValueAtTime(opts.filterHz, ctx.currentTime);
      tail.connect(f);
      tail = f;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.volume ?? 0.7, ctx.currentTime);
    tail.connect(g);
    if (typeof opts.pan === 'number' && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, opts.pan)), ctx.currentTime);
      g.connect(panner);
      panner.connect(this.sfxGain);
    } else {
      g.connect(this.sfxGain);
    }
    src.start(ctx.currentTime);
    return true;
  }

  triggerTone(
    type: OscillatorType,
    fStart: number,
    fEnd: number,
    dur: number,
    peakVol: number,
    attack = 0.01,
    startOffset = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fStart, t);
    if (fEnd !== fStart) osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peakVol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  getContext(): AudioContext | null { return this.ctx; }
  getSfxGain(): GainNode | null { return this.sfxGain; }
  getSamples(): Map<SampleId, AudioBuffer> { return this.samples; }
}
