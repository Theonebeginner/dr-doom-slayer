import type {
  BeamTracer,
  FloatingCallout,
  HitMarkerKind,
  HitMarkerState,
  PlayerPowerId,
} from './types';

export interface JuiceConfig {
  hitStopEnabled: boolean;
  screenShakeEnabled: boolean;
  screenShakeIntensity: number;
}

export class EffectsController {
  readonly beams: BeamTracer[] = [];
  readonly callouts: FloatingCallout[] = [];
  readonly hitMarkers: HitMarkerState[] = [];

  trauma = 0;
  hurtFlash = 0;
  screenFlashAlpha = 0;
  screenFlashColor = '#ffffff';
  hitStopTimer = 0;
  roundBannerTimer = 0;

  private juiceConfig: JuiceConfig = {
    hitStopEnabled: true,
    screenShakeEnabled: true,
    screenShakeIntensity: 1.0,
  };

  private nextCalloutId = 1;

  setJuiceConfig(config: JuiceConfig): void {
    this.juiceConfig = { ...config };
    if (!this.juiceConfig.hitStopEnabled) this.hitStopTimer = 0;
    if (!this.juiceConfig.screenShakeEnabled) this.trauma = 0;
  }

  spawnBeam(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    secondaryColor: string,
    style: PlayerPowerId
  ): void {
    this.beams.push({
      x1,
      y1,
      x2,
      y2,
      color,
      secondaryColor,
      life: 0.36,
      maxLife: 0.36,
      style,
    });
    if (this.beams.length > 8) this.beams.shift();
  }

  spawnCallout(x: number, y: number, text: string, color: string, scale = 1.0): void {
    this.callouts.push({
      id: this.nextCalloutId++,
      x: Math.max(0.16, Math.min(0.84, x)),
      y: Math.max(0.14, Math.min(0.86, y)),
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
      scale,
    });
    if (this.callouts.length > 10) this.callouts.shift();
  }

  spawnHitMarker(x: number, y: number, kind: HitMarkerKind, color: string): void {
    const maxTimer = kind === 'crit' ? 0.45 : kind === 'deflect' ? 0.4 : 0.34;
    this.hitMarkers.push({ x, y, kind, timer: maxTimer, maxTimer, color });
    if (this.hitMarkers.length > 10) this.hitMarkers.shift();
  }

  addTrauma(amount: number): void {
    if (!this.juiceConfig.screenShakeEnabled) return;
    this.trauma = Math.min(1, this.trauma + amount);
  }

  triggerHitStop(durationSec: number): void {
    if (!this.juiceConfig.hitStopEnabled) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, durationSec);
  }

  triggerScreenFlash(color: string, alpha = 0.28): void {
    this.screenFlashColor = color;
    this.screenFlashAlpha = Math.max(this.screenFlashAlpha, Math.min(0.65, alpha));
  }

  triggerHurt(): void {
    this.hurtFlash = 1.0;
    this.triggerScreenFlash('#ef4444', 0.28);
    this.addTrauma(0.48);
  }

  startRoundBanner(durationSec = 2.8): void {
    this.roundBannerTimer = durationSec;
  }

  update(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 2.8);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.4);
    this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dt * 3.8);
    this.roundBannerTimer = Math.max(0, this.roundBannerTimer - dt);
    this.hitStopTimer = this.juiceConfig.hitStopEnabled ? Math.max(0, this.hitStopTimer - dt) : 0;

    for (let i = this.hitMarkers.length - 1; i >= 0; i--) {
      this.hitMarkers[i].timer -= dt;
      if (this.hitMarkers[i].timer <= 0) this.hitMarkers.splice(i, 1);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].life -= dt;
      if (this.callouts[i].life <= 0) this.callouts.splice(i, 1);
    }
  }

  getShakeOffset(): { x: number; y: number } {
    if (!this.juiceConfig.screenShakeEnabled || this.trauma <= 0) {
      return { x: 0, y: 0 };
    }
    const shakeMag = this.trauma * this.trauma * 12 * this.juiceConfig.screenShakeIntensity;
    return {
      x: (Math.random() * 2 - 1) * shakeMag,
      y: (Math.random() * 2 - 1) * shakeMag,
    };
  }

  reset(clearBanner = true): void {
    this.beams.length = 0;
    this.callouts.length = 0;
    this.hitMarkers.length = 0;
    this.trauma = 0;
    this.hurtFlash = 0;
    this.screenFlashAlpha = 0;
    this.hitStopTimer = 0;
    if (clearBanner) this.roundBannerTimer = 0;
  }
}
