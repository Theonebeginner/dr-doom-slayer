import { PEN_COLORS, type PenColorId } from '../types/settings';
import { getPowerForSlot, type SimulationState } from './rules';
import { miniatureSprites } from './spriteLoader';
import { vfx2dBank } from './vfxTextures';
import {
  DOOM_ARENA_BG_URL,
  drawAmbientCitadelLightning,
  drawCitadelBackdrop,
} from './render2d/backdrop';
import { drawArcaneSigil } from './render2d/bossDoom2d';
import { drawChaosSmokeCloud } from './render2d/bossWitch2d';
import { drawBeamTracers, drawCallouts, drawParticles } from './render2d/combatFx2d';
import { drawHitMarkers, drawPowerCrosshair } from './render2d/crosshair2d';
import { drawEnemy2D } from './render2d/enemyDispatcher';
import { drawFirstPersonHeroGauntlet } from './render2d/gauntlet2d';
import {
  drawArcaneHandPolygon,
  drawHeroShield,
  drawShowdownHolsterBox,
} from './render2d/handAndShield2d';
import { drawFrameEffects, drawOverlayTargetsAndBars } from './render2d/overlayTelegraphs';
import type {
  AimPoint,
  BeamTracer,
  FloatingCallout,
  GameState,
  HitMarkerState,
  ParticleSlot,
} from './types';

export { DOOM_ARENA_BG_URL };

export interface RenderContextData {
  gameState: GameState;
  sim: SimulationState;
  aimPoints: AimPoint[];
  eraserActive: boolean;
  eraserX: number;
  eraserY: number;
  penColor: PenColorId;
  particles: ParticleSlot[];
  beams: BeamTracer[];
  callouts: FloatingCallout[];
  hitMarkers?: HitMarkerState[];
  shakeOffsetX: number;
  shakeOffsetY: number;
  hurtFlash: number;
  screenFlashAlpha?: number;
  screenFlashColor?: string;
  timeSec: number;
  titleCursorX: number;
  titleCursorY: number;
  handMissing: boolean;
  showHolsterZone: boolean;
  handHolstered: boolean;
}

export class DoomArenaRenderer {
  private pageBounds = { x: 0, y: 0, w: 1, h: 1 };
  private bgCache: HTMLCanvasElement | null = null;
  private bgCacheKey = '';
  private bgImage: HTMLImageElement | null = null;
  private bgImageLoaded = false;

  constructor() {
    vfx2dBank.preload();
  }

  private ensure2dFallbackAssets(): void {
    miniatureSprites.preload();
    if (!this.bgImage && typeof Image !== 'undefined') {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        this.bgImageLoaded = true;
        this.bgCacheKey = '';
      };
      img.src = DOOM_ARENA_BG_URL;
      this.bgImage = img;
    }
  }

  getPageBounds(): { x: number; y: number; w: number; h: number } {
    return this.pageBounds;
  }

  private ensureBackgroundCache(width: number, height: number, round: number): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${Math.round(width)}x${Math.round(height)}:${round}:${this.bgImageLoaded ? 1 : 0}`;
    if (this.bgCache && this.bgCacheKey === key) {
      return this.bgCache;
    }
    if (!this.bgCache) {
      this.bgCache = document.createElement('canvas');
    }
    this.bgCache.width = Math.max(1, Math.round(width));
    this.bgCache.height = Math.max(1, Math.round(height));
    const bctx = this.bgCache.getContext('2d');
    if (!bctx) return null;

    drawCitadelBackdrop(bctx, width, height, round, this.bgImage, this.bgImageLoaded);
    this.bgCacheKey = key;
    return this.bgCache;
  }

  render(ctx: CanvasRenderingContext2D, width: number, height: number, data: RenderContextData): void {
    this.ensure2dFallbackAssets();
    const {
      gameState,
      sim,
      aimPoints,
      eraserActive,
      eraserX,
      eraserY,
      penColor,
      particles,
      beams,
      callouts,
      hitMarkers = [],
      shakeOffsetX,
      shakeOffsetY,
      hurtFlash,
      screenFlashAlpha = 0,
      screenFlashColor = '#ffffff',
      timeSec,
      handMissing,
      showHolsterZone,
      handHolstered,
    } = data;

    const power = getPowerForSlot(sim.activePowerSlot);
    const coreOverride = PEN_COLORS[penColor];
    const activePrimary = penColor === 'blue' ? power.primaryColor : coreOverride.primary;
    const activeSecondary = penColor === 'blue' ? power.secondaryColor : coreOverride.secondary;
    const activeTrail = penColor === 'blue' ? power.trailColor : coreOverride.trail;

    this.pageBounds = { x: shakeOffsetX, y: shakeOffsetY, w: width, h: height };
    ctx.save();

    const cachedBg = this.ensureBackgroundCache(width, height, sim.wave);
    if (cachedBg && cachedBg.width > 0 && cachedBg.height > 0) {
      if (shakeOffsetX !== 0 || shakeOffsetY !== 0) {
        ctx.fillStyle = '#040906';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(cachedBg, shakeOffsetX, shakeOffsetY);
    } else {
      drawCitadelBackdrop(ctx, width, height, sim.wave, this.bgImage, this.bgImageLoaded);
    }

    drawAmbientCitadelLightning(ctx, width, height, timeSec, gameState === 'title');

    if (gameState === 'title') {
      ctx.restore();
      return;
    }

    const px = shakeOffsetX;
    const py = shakeOffsetY;
    const pw = width;
    const ph = height;

    if (showHolsterZone) {
      drawShowdownHolsterBox(ctx, px, py, pw, ph, handHolstered, sim.showdown?.phase === 'draw');
    }

    for (let i = 0; i < sim.arcaneMarks.length; i++) {
      drawArcaneSigil(ctx, px, py, pw, ph, sim.arcaneMarks[i], timeSec);
    }

    for (let i = 0; i < aimPoints.length; i++) {
      const lm = aimPoints[i].shadowLandmarks;
      if (lm) {
        drawArcaneHandPolygon(ctx, px, py, pw, ph, lm, activePrimary);
      }
    }

    const sorted = [...sim.enemies].sort((a, b) => a.scale - b.scale);
    for (let i = 0; i < sorted.length; i++) {
      drawEnemy2D(ctx, px, py, pw, ph, sorted[i], timeSec);
    }

    for (let i = 0; i < sim.smokeClouds.length; i++) {
      drawChaosSmokeCloud(ctx, px, py, pw, ph, sim.smokeClouds[i], timeSec);
    }

    drawBeamTracers(ctx, px, py, pw, ph, beams, timeSec);
    drawParticles(ctx, px, py, pw, ph, particles);

    if (eraserActive) {
      drawHeroShield(ctx, px + eraserX * pw, py + eraserY * ph, Math.min(pw, ph) * 0.145, power, timeSec);
    }

    drawCallouts(ctx, px, py, pw, ph, callouts);
    drawHitMarkers(ctx, px, py, pw, ph, hitMarkers);

    if (aimPoints.length > 0) {
      drawFirstPersonHeroGauntlet(ctx, px, py, pw, ph, aimPoints[0], power, activePrimary, activeSecondary, timeSec);
    }

    for (let i = 0; i < aimPoints.length; i++) {
      drawPowerCrosshair(
        ctx, px, py, pw, ph, aimPoints[i], power,
        activePrimary, activeSecondary, activeTrail,
        penColor === 'glitter', timeSec, handMissing && i === 0
      );
    }

    drawFrameEffects(ctx, px, py, pw, ph, sim, hurtFlash, screenFlashAlpha, screenFlashColor, activePrimary, power.heroName);
    ctx.restore();
  }

  /**
   * Transparent 2D tactical overlay drawn over the live Three.js 3D WebGL viewport.
   */
  renderOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, data: RenderContextData): void {
    const {
      gameState,
      sim,
      aimPoints,
      penColor,
      beams,
      particles,
      callouts,
      hitMarkers = [],
      shakeOffsetX,
      shakeOffsetY,
      hurtFlash,
      screenFlashAlpha = 0,
      screenFlashColor = '#ffffff',
      timeSec,
      handMissing,
      showHolsterZone,
      handHolstered,
    } = data;

    ctx.clearRect(0, 0, width, height);
    this.pageBounds = { x: 0, y: 0, w: width, h: height };
    if (gameState === 'title') return;

    const power = getPowerForSlot(sim.activePowerSlot);
    const coreOverride = PEN_COLORS[penColor];
    const activePrimary = penColor === 'blue' ? power.primaryColor : coreOverride.primary;
    const activeSecondary = penColor === 'blue' ? power.secondaryColor : coreOverride.secondary;
    const activeTrail = penColor === 'blue' ? power.trailColor : coreOverride.trail;

    const px = shakeOffsetX * 0.35;
    const py = shakeOffsetY * 0.35;
    const pw = width;
    const ph = height;

    ctx.save();

    if (showHolsterZone) {
      drawShowdownHolsterBox(ctx, px, py, pw, ph, handHolstered, sim.showdown?.phase === 'draw');
    }

    for (let i = 0; i < aimPoints.length; i++) {
      const lm = aimPoints[i].shadowLandmarks;
      if (lm) {
        drawArcaneHandPolygon(ctx, px, py, pw, ph, lm, activePrimary);
      }
    }

    drawOverlayTargetsAndBars(ctx, px, py, pw, ph, sim.enemies, timeSec);
    if (beams.length > 0) drawBeamTracers(ctx, px, py, pw, ph, beams, timeSec);
    if (particles.length > 0) drawParticles(ctx, px, py, pw, ph, particles);
    if (callouts.length > 0) drawCallouts(ctx, px, py, pw, ph, callouts);
    if (hitMarkers.length > 0) drawHitMarkers(ctx, px, py, pw, ph, hitMarkers);

    let peakHitFlare = 0;
    for (let i = 0; i < hitMarkers.length; i++) {
      const hm = hitMarkers[i];
      if (hm.timer > 0) {
        peakHitFlare = Math.max(peakHitFlare, hm.timer / Math.max(0.01, hm.maxTimer));
      }
    }

    for (let i = 0; i < aimPoints.length; i++) {
      drawPowerCrosshair(
        ctx, px, py, pw, ph, aimPoints[i], power,
        activePrimary, activeSecondary, activeTrail,
        penColor === 'glitter', timeSec, handMissing && i === 0, peakHitFlare
      );
    }

    drawFrameEffects(ctx, px, py, pw, ph, sim, hurtFlash, screenFlashAlpha, screenFlashColor, activePrimary, power.heroName);
    ctx.restore();
  }
}
