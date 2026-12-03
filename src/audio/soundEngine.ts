import type { AudioPack } from '../types/settings';
import type { GameState, PlayerPowerId } from '../game/types';
import { POWER_SHOT_SAMPLES } from './assetManifest';
import { SoundBank } from './soundBank';
import type { SampleId } from './assetManifest';

export class SoundEngine {
  private readonly bank = new SoundBank();
  private pack: AudioPack = 'backbencher';

  setPack(pack: AudioPack): void { this.pack = pack; }
  setMuted(muted: boolean): void { this.bank.setMuted(muted); }
  setMusicEnabled(enabled: boolean): void { this.bank.setMusicEnabled(enabled); }
  setMusicContext(gameState: GameState, wave: number, slowMo = false, isShowdownWaiting = false): void {
    this.bank.setMusicContext(gameState, wave, slowMo, isShowdownWaiting);
  }
  unlockAndStart(): void { this.bank.unlockAndStart(); }
  destroy(): void { this.bank.destroy(); }

  private pitchJitter(v = 0.06): number {
    return 1 + (Math.random() * 2 - 1) * v;
  }

  private normPan(x?: number): number {
    return typeof x === 'number' ? (x - 0.5) * 1.15 : 0;
  }

  playShot(critical = false, powerId: PlayerPowerId = 'thor_odin', aimX = 0.5): void {
    const jitter = this.pitchJitter(0.06);
    const pan = this.normPan(aimX);
    const vol = (this.pack === 'tactical' ? 0.64 : 0.80) * (critical ? 1.1 : 1.0);
    const played = this.bank.playSample(POWER_SHOT_SAMPLES[powerId], {
      volume: Math.min(1.0, vol),
      rate: jitter * (critical ? 1.07 : 1.0),
      pan,
    });
    if (critical) {
      this.bank.playSample('hit_metal', { volume: 0.42, rate: 1.08 * jitter, pan });
    }
    if (!played) {
      const baseFreq = powerId === 'tony_stark' ? 1180 : powerId === 'captain_marvel' ? 860 : powerId === 'thanos' || powerId === 'sovereign_all' ? 240 : 640;
      const oscType = powerId === 'tony_stark' ? 'sawtooth' : powerId === 'thor_odin' ? 'triangle' : 'sine';
      this.bank.triggerTone(oscType, baseFreq * jitter, 95 * jitter, 0.17, 0.24);
    }
  }

  playDryClick(): void {
    if (this.bank.playSample('ui_click', { volume: 0.55, rate: 1.25 })) return;
    if (this.bank.playSample('reload_mech', { volume: 0.42, rate: 1.55 })) return;
    this.bank.triggerTone('sine', 1900 * this.pitchJitter(0.06), 700, 0.03, 0.16, 0.002);
  }

  playHit(headshot = false, hitX = 0.5, combo = 1): void {
    const pan = this.normPan(hitX);
    const comboStep = 1 + Math.min(8, Math.max(0, combo - 1)) * 0.025;
    const played = this.bank.playSample(headshot ? 'hit_metal' : 'hit_flesh', {
      volume: headshot ? 0.85 : 0.66,
      rate: this.pitchJitter(0.05) * comboStep,
      pan,
    });
    if (!played) {
      this.bank.triggerTone(headshot ? 'triangle' : 'sine', (headshot ? 1020 : 520) * comboStep, 240, 0.1, 0.2, 0.003);
    }
  }

  playShardBreak(x = 0.5): void {
    this.bank.playSample('glass_shatter', { volume: 0.78, rate: this.pitchJitter(0.08), pan: this.normPan(x) });
  }

  playBossDefeat(isFinalBoss = false): void {
    if (!this.bank.ensureContext()) return;
    this.bank.duckMusic(0.24, 0.55);
    this.bank.playSample('explosion_ko', { volume: isFinalBoss ? 0.98 : 0.86, rate: isFinalBoss ? 0.88 : 0.96 });
    this.bank.playSample('sub_boom', { volume: 0.84, rate: 0.82 });
    if (isFinalBoss) this.bank.playSample('thunder_clap', { volume: 0.76, rate: 0.92 });
  }

  playBossAbility(tag: string, x = 0.5): void {
    const upper = tag.toUpperCase();
    const pan = this.normPan(x);
    if (upper.includes('SMASH') || upper.includes('STONE')) {
      this.bank.playSample('boss_roar', { volume: 0.88, rate: 0.94, pan });
      this.bank.playSample('boss_throw', { volume: 0.68, rate: 1.0, pan });
    } else if (upper.includes('CHAKRA') || upper.includes('MANDALA') || upper.includes('THROW')) {
      this.bank.playSample('boss_throw', { volume: 0.82, rate: 1.04, pan });
      this.bank.playSample('beam_whoosh', { volume: 0.42, rate: 1.2, pan });
    } else if (upper.includes('DOOM') || upper.includes('ARCANE') || upper.includes('CHAOS')) {
      this.bank.playSample('magic_cast', { volume: 0.85, rate: 0.98, pan });
    } else {
      this.bank.playSample('magic_cast', { volume: 0.72, rate: 1.08, pan });
      this.bank.playSample('boss_throw', { volume: 0.55, rate: 0.96, pan });
    }
  }

  playTelegraphWarning(): void {
    if (!this.bank.playSample('boss_throw', { volume: 0.42, rate: 1.28 })) {
      this.bank.triggerTone('sawtooth', 520, 880, 0.17, 0.14, 0.03);
    }
  }

  playUiLaunch(): void {
    if (!this.bank.ensureContext()) return;
    this.bank.playSample('ui_click', { volume: 0.72, rate: 1.0 });
    this.bank.playSample('thunder_clap', { volume: 0.65, rate: 1.1 });
  }

  playReload(): void {
    if (!this.bank.playSample('reload_mech', { volume: 0.82, rate: this.pitchJitter(0.04) })) {
      this.bank.triggerTone('triangle', 280, 920, 0.27, 0.18, 0.05);
    }
  }

  playEraserStamp(deflected = false, x = 0.5): void {
    const pan = this.normPan(x);
    if (deflected) {
      if (!this.bank.playSample('shield_clang', { volume: 0.90, rate: this.pitchJitter(0.06), pan })) {
        this.bank.triggerTone('triangle', 440, 980, 0.17, 0.28, 0.004);
      }
      return;
    }
    if (!this.bank.playSample('shield_up', { volume: 0.76, rate: this.pitchJitter(0.05), pan })) {
      this.bank.triggerTone('sine', 210, 84, 0.17, 0.2, 0.004);
    }
  }

  playPageTear(): void {
    this.bank.playSample('sub_boom', { volume: 0.68, rate: 1.0 });
    this.bank.playSample('thunder_clap', { volume: 0.58, rate: 1.15 });
  }

  playSchoolBell(): void {
    this.bank.duckMusic(0.28, 0.35);
    if (!this.bank.playSample('bell_heavy', { volume: 0.90, rate: 0.98 })) {
      this.bank.triggerTone('sine', 523.25, 523.25, 0.75, 0.14, 0.005);
    }
  }

  playGhostScratch(): void {
    this.bank.playSample('magic_cast', { volume: 0.60, rate: 0.86 });
  }

  playPlayerHurt(): void {
    this.bank.duckMusic(0.28, 0.25);
    if (!this.bank.playSample('player_hurt', { volume: 0.88, rate: this.pitchJitter(0.04) })) {
      this.bank.triggerTone('sawtooth', 150, 36, 0.3, 0.32, 0.004);
    }
  }

  playGameOverSting(): void {
    if (!this.bank.ensureContext()) return;
    this.bank.duckMusic(0.20, 0.9);
    if (!this.bank.playSample('gameover_sting', { volume: 0.85, rate: 1.0 })) {
      this.playPlayerHurt();
    }
  }

  playVictoryFanfare(): void {
    if (!this.bank.ensureContext()) return;
    this.bank.duckMusic(0.22, 1.0);
    if (!this.bank.playSample('victory_fanfare', { volume: 0.88, rate: 1.0 })) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        this.bank.triggerTone('triangle', f, f, 0.65, 0.18, 0.02, idx * 0.1);
      });
    }
  }

  getSpatialAudioContext(): AudioContext | null { return this.bank.getContext(); }
  getSpatialAudioSamples(): Map<SampleId, AudioBuffer> { return this.bank.getSamples(); }
  getSfxGain(): GainNode | null { return this.bank.getSfxGain(); }
}
