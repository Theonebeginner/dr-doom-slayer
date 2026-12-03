/**
 * Impact Coordinator — AAA "juice" synchronization.
 *
 * Marvel Rivals combat feel comes from everything landing on the exact same
 * frame: sound + particle burst + hit marker + screen shake + hit stop +
 * bloom flash + chromatic aberration. This class coordinates all of that
 * from a single impact event.
 */

import type { AudioPack, UserSettings } from '../../types/settings';
import type { EnemyType, PlayerPowerId } from '../types';
import type { ShotResolution } from '../rules/types';
import { SpatialAudioEngine } from '../../audio/spatialAudio';
import { BloomPostProcess } from './bloomPostProcess';
import { EffectsController } from '../effects';

export interface ImpactEvent {
  kind: 'hit' | 'headshot' | 'critical' | 'deflect' | 'dry' | 'enemy-hit-player' | 'miss';
  /** Normalized world position 0..1 */
  x: number;
  y: number;
  /** Which hero power fired the shot */
  power?: PlayerPowerId;
  /** Distance from player to target (0..1+) for audio attenuation */
  distance?: number;
  /** Combo multiplier for sound layering */
  combo?: number;
  /** Screen space px,py for VFX placement */
  screenX?: number;
  screenY?: number;
}

export interface ImpactConfig {
  hitStop: { light: number; heavy: number; crit: number };
  screenShake: { light: number; heavy: number; crit: number };
  screenFlash: { light: { color: string; alpha: number }; heavy: { color: string; alpha: number }; crit: { color: string; alpha: number } };
  bloomIntensity: { base: number; crit: number };
  chromaticAberration: { crit: number };
}

export class ImpactCoordinator {
  private audio: SpatialAudioEngine | null;
  private bloom: BloomPostProcess;
  private effects: EffectsController;
  private config: ImpactConfig;
  private ctx!: CanvasRenderingContext2D;
  private px = 0; // page origin x
  private py = 0; // page origin y
  private pw = 1; // page width
  private ph = 1; // page height

  constructor(
    audio: SpatialAudioEngine | null,
    bloom: BloomPostProcess,
    effects: EffectsController,
    config: Partial<ImpactConfig> = {}
  ) {
    this.audio = audio;
    this.bloom = bloom;
    this.effects = effects;
    this.config = {
      hitStop: { light: 0.035, heavy: 0.048, crit: 0.062 },
      screenShake: { light: 0.18, heavy: 0.32, crit: 0.55 },
      screenFlash: {
        light: { color: '#ffffff', alpha: 0.12 },
        heavy: { color: '#facc15', alpha: 0.22 },
        crit: { color: '#ef4444', alpha: 0.35 },
      },
      bloomIntensity: { base: 0.5, crit: 0.9 },
      chromaticAberration: { crit: 6 },
      ...config,
    };
  }

  setAudio(audio: SpatialAudioEngine | null): void {
    this.audio = audio;
  }

  setPageBounds(px: number, py: number, pw: number, ph: number): void {
    this.px = px; this.py = py; this.pw = pw; this.ph = ph;
  }

  /**
   * Fire a complete AAA impact from a shot resolution.
   * This is the single call site for all hit juice.
   */
  resolveShotImpact(res: ShotResolution, aimX: number, aimY: number): void {
    const kind = res.critical ? 'critical' : res.headshot ? 'headshot' : res.hit ? 'hit' : 'miss';
    const x = res.hitX ?? aimX;
    const y = res.hitY ?? aimY;
    const screenX = this.px + x * this.pw;
    const screenY = this.py + y * this.ph;

    this.triggerImpact({
      kind,
      x, y,
      distance: 0.4, // typical enemy distance
      combo: res.comboDelta ?? 1,
      screenX, screenY,
      power: res.enemyType === 'doctor_doom' ? 'sovereign_all' : undefined,
    });
  }

  /**
   * Trigger the full AAA impact stack: sound + VFX + shake + stop + flash.
   */
  triggerImpact(ev: ImpactEvent): void {
    const now = performance.now();

    // --- 1. AUDIO (positioned, layered) ---
    switch (ev.kind) {
      case 'critical':
        this.audio?.playImpact({
          kind: 'crit', x: ev.x, y: ev.y, distance: ev.distance ?? 0.4, volume: 1.0,
        });
        break;
      case 'headshot':
        this.audio?.playImpact({
          kind: 'metal', x: ev.x, y: ev.y, distance: ev.distance ?? 0.4, volume: 0.9,
        });
        break;
      case 'hit':
        this.audio?.playImpact({
          kind: 'flesh', x: ev.x, y: ev.y, distance: ev.distance ?? 0.4, volume: 0.7,
        });
        break;
      case 'deflect':
        this.audio?.playShieldDeflect({ x: ev.x, y: ev.y, distance: ev.distance ?? 0.3 });
        break;
      case 'dry':
        // dry click handled separately by engine
        break;
      case 'enemy-hit-player':
        this.audio?.playPlayerHurt();
        break;
    }

    // --- 2. HIT STOP (freeze frame) ---
    const stopDur = ev.kind === 'critical'
      ? this.config.hitStop.crit
      : ev.kind === 'headshot' || ev.kind === 'hit'
        ? this.config.hitStop.heavy
        : this.config.hitStop.light;
    this.effects.triggerHitStop(stopDur);

    // --- 3. SCREEN SHAKE ---
    const shakeAmt = ev.kind === 'critical'
      ? this.config.screenShake.crit
      : ev.kind === 'headshot' || ev.kind === 'hit'
        ? this.config.screenShake.heavy
        : this.config.screenShake.light;
    this.effects.addTrauma(shakeAmt);

    // --- 4. SCREEN FLASH ---
    const flash = ev.kind === 'critical'
      ? this.config.screenFlash.crit
      : ev.kind === 'headshot' || ev.kind === 'hit'
        ? this.config.screenFlash.heavy
        : this.config.screenFlash.light;
    this.effects.triggerScreenFlash(flash.color, flash.alpha);

    // --- 5. BLOOM FLASH (brief intensity boost) ---
    if (ev.kind === 'critical') {
      this.bloom.setConfig({ intensity: this.config.bloomIntensity.crit });
      setTimeout(() => {
        this.bloom.setConfig({ intensity: this.config.bloomIntensity.base });
      }, 120);
    }

    // --- 6. PARTICLE BURST ---
    // Handled by engine particles, but we flag the kind here for bloom intensity
    const particleCount = ev.kind === 'critical' ? 40 : ev.kind === 'headshot' ? 28 : ev.kind === 'hit' ? 18 : 0;

    // --- 7. SCREEN-SPACE IMPACT VFX (drawn each frame until decayed) ---
    // Stored on effects for the renderer to draw
    (this.effects as any).activeImpact = {
      x: ev.screenX ?? this.px + ev.x * this.pw,
      y: ev.screenY ?? this.py + ev.y * this.ph,
      kind: ev.kind,
      startTime: now,
      decaySec: ev.kind === 'critical' ? 0.45 : 0.3,
      chromaticAberration: ev.kind === 'critical' ? this.config.chromaticAberration.crit : 0,
      color: ev.kind === 'critical' ? '#ef4444' : ev.kind === 'headshot' ? '#facc15' : '#38bdf8',
    };
  }

  /**
   * Draw screen-space impact effects (call each frame in renderer after base draw).
   * Returns true while an impact is still active.
   */
  drawScreenImpact(dt: number): boolean {
    const imp = (this.effects as any).activeImpact;
    if (!imp) return false;

    const elapsed = (performance.now() - imp.startTime) / 1000;
    const progress = Math.min(1, elapsed / imp.decaySec);

    if (progress >= 1) {
      (this.effects as any).activeImpact = null;
      return false;
    }

    const { ctx } = this;
    const cx = imp.x;
    const cy = imp.y;

    // Chromatic aberration flash (critical only)
    const aberration = imp.chromaticAberration * (1 - progress);
    if (aberration > 0) {
      this.bloom.compositeBloom(aberration);
    }

    if (imp.kind === 'critical') {
      // Big shockwave + burst
      this.bloom.drawShockwave(cx, cy, progress, imp.color, 520);
      this.bloom.drawImpactBurst(cx, cy, progress, imp.color, 20);
    } else if (imp.kind === 'headshot') {
      this.bloom.drawShockwave(cx, cy, progress, '#facc15', 360);
      this.bloom.drawImpactBurst(cx, cy, progress, '#facc15', 12);
    } else if (imp.kind === 'hit') {
      this.bloom.drawShockwave(cx, cy, progress, '#38bdf8', 240);
    } else if (imp.kind === 'deflect') {
      this.bloom.drawShockwave(cx, cy, progress, '#22d3ee', 300);
      this.bloom.drawImpactBurst(cx, cy, progress, '#22d3ee', 14);
    }

    return true;
  }

  /**
   * Play a boss ability with cinematic audio + screen shake.
   */
  playBossAbilityCinematic(tag: string, x: number, y: number, distance: number = 0.7): void {
    this.audio?.playBossAbility({ tag, x, y, distance, volume: 1.0 });
    this.effects.addTrauma(0.25);
    this.effects.triggerScreenFlash('#a855f7', 0.15);
    this.bloom.setConfig({ intensity: 0.75 });
    setTimeout(() => this.bloom.setConfig({ intensity: 0.5 }), 200);
  }

  /**
   * Play showdown thunder bell - the definitive AAA moment.
   */
  playShowdownBell(): void {
    this.audio?.playShowdownBell();
    this.effects.addTrauma(0.6);
    this.effects.triggerScreenFlash('#facc15', 0.4);
    this.bloom.setConfig({ intensity: 1.0 });
    setTimeout(() => this.bloom.setConfig({ intensity: 0.5 }), 150);
  }

  setJuiceConfig(s: UserSettings): void {
    // UserSettings may carry juice toggles; guard for missing keys
    const hitStop = s.hitStopEnabled !== undefined ? s.hitStopEnabled : true;
    const shake = s.screenShakeEnabled !== undefined ? s.screenShakeEnabled : true;
    const intensity = s.screenShakeIntensity ?? 1.0;
    this.effects.setJuiceConfig({ hitStopEnabled: hitStop, screenShakeEnabled: shake, screenShakeIntensity: intensity });
  }

  destroy(): void {
    this.bloom.reset();
  }
}
