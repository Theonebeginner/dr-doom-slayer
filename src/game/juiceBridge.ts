import { SpatialAudioEngine } from '../audio/spatialAudio';
import type { UserSettings } from '../types/settings';
import type { GameAudio } from './audio';
import type { EffectsController } from './effects';
import { BloomPostProcess } from './vfx/bloomPostProcess';
import { ImpactCoordinator } from './vfx/impactCoordinator';

/**
 * Coordinates optional 2D bloom post-processing, spatial audio listener updates,
 * and unified impact FX outside the core game engine loop.
 */
export class JuiceBridge {
  private spatialAudio: SpatialAudioEngine | null = null;
  private readonly bloom: BloomPostProcess;
  private impact: ImpactCoordinator | null = null;
  private readonly audio: GameAudio;
  private readonly effects: EffectsController;
  private latestSettings: UserSettings;

  constructor(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    audio: GameAudio,
    effects: EffectsController,
    settings: UserSettings
  ) {
    this.audio = audio;
    this.effects = effects;
    this.latestSettings = { ...settings };
    this.bloom = new BloomPostProcess(ctx, width, height);
    this.impact = new ImpactCoordinator(null, this.bloom, this.effects);
    this.impact.setJuiceConfig(this.latestSettings);
    this.ensureSpatialAudio();
  }

  applySettings(settings: UserSettings): void {
    this.latestSettings = { ...settings };
    this.effects.setJuiceConfig({
      hitStopEnabled: settings.hitStopEnabled,
      screenShakeEnabled: settings.screenShakeEnabled,
      screenShakeIntensity: settings.screenShakeIntensity,
    });
    this.impact?.setJuiceConfig(settings);
  }

  ensureSpatialAudio(): void {
    if (this.spatialAudio) return;
    const ctx = this.audio.getSpatialAudioContext();
    const sfxGain = this.audio.getSfxGain();
    if (!ctx || !sfxGain) return;
    const spatial = new SpatialAudioEngine(ctx, sfxGain);
    spatial.setBuffers(this.audio.getSpatialAudioSamples());
    this.spatialAudio = spatial;
    if (this.impact) {
      this.impact.setAudio(spatial);
    } else {
      this.impact = new ImpactCoordinator(spatial, this.bloom, this.effects);
    }
    this.impact.setJuiceConfig(this.latestSettings);
  }

  updateListener(aimX?: number, aimY?: number): void {
    this.ensureSpatialAudio();
    if (this.spatialAudio && aimX !== undefined && aimY !== undefined) {
      this.spatialAudio.setListener(aimX, aimY);
    }
  }

  getImpact(): ImpactCoordinator | undefined {
    return this.impact ?? undefined;
  }

  resize(width: number, height: number): void {
    this.bloom.resize(width, height);
  }

  renderPostProcess(dt: number): void {
    this.bloom.extractBrights();
    this.bloom.blurBloom();
    this.impact?.drawScreenImpact(dt);
    this.bloom.compositeBloom();
  }

  destroy(): void {
    this.spatialAudio?.destroy();
    this.impact?.destroy();
    this.bloom.reset();
  }
}
