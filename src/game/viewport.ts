import type { PenColorId } from '../types/settings';
import type { WebcamSnapshot } from '../vision/webcamTracker';
import type { EffectsController } from './effects';
import type { InputController } from './input';
import type { ParticlePool } from './particles';
import { DoomArenaRenderer, type RenderContextData } from './renderer';
import type { SimulationState } from './rules';
import { DoomCitadel3DRenderer } from './three3d/citadelScene';
import type { GameState } from './types';

export class ViewportRenderer {
  private readonly renderer = new DoomArenaRenderer();
  private scene3d: DoomCitadel3DRenderer | null = null;
  private width = 1280;
  private height = 720;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly ctx: CanvasRenderingContext2D,
    webglMount?: HTMLElement | null
  ) {
    if (webglMount) {
      try {
        this.scene3d = new DoomCitadel3DRenderer(webglMount);
      } catch {
        this.scene3d = null;
      }
    }
  }

  get isSoftwareGl(): boolean {
    return Boolean(this.scene3d?.isSoftwareGl);
  }

  get has3dScene(): boolean {
    return this.scene3d !== null;
  }

  scheduleSoftwareFrame(cb: () => void): void {
    this.scene3d?.scheduleAfterDraw(cb);
  }

  getPageBounds(): { x: number; y: number; w: number; h: number } {
    return this.renderer.getPageBounds();
  }

  resize(): boolean {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.round(this.width);
    this.canvas.height = Math.round(this.height);
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.scene3d?.resize(this.width, this.height);
    return true;
  }

  draw(
    dt: number,
    timeSec: number,
    gameState: GameState,
    sim: SimulationState,
    penColor: PenColorId,
    input: InputController,
    effects: EffectsController,
    particles: ParticlePool,
    webcamSnap: WebcamSnapshot | null
  ): void {
    const shake = effects.getShakeOffset();
    const drawInput = input.getDrawInputSnapshot(webcamSnap);
    const frameData: RenderContextData = {
      gameState,
      sim,
      aimPoints: input.aimPoints,
      eraserActive: drawInput.eraserActive,
      eraserX: input.aimPoints[0].x,
      eraserY: input.aimPoints[0].y,
      penColor,
      particles: particles.slots,
      beams: effects.beams,
      callouts: effects.callouts,
      hitMarkers: effects.hitMarkers,
      shakeOffsetX: shake.x,
      shakeOffsetY: shake.y,
      hurtFlash: effects.hurtFlash,
      screenFlashAlpha: effects.screenFlashAlpha,
      screenFlashColor: effects.screenFlashColor,
      timeSec,
      titleCursorX: input.mouseNormX,
      titleCursorY: input.mouseNormY,
      handMissing: drawInput.handMissing,
      showHolsterZone:
        gameState === 'playing' &&
        sim.mode === 'showdown' &&
        sim.showdown !== null &&
        sim.showdown.phase !== 'resolved',
      handHolstered: drawInput.handHolstered,
    };

    if (this.scene3d) {
      this.scene3d.render(frameData, dt);
      this.renderer.renderOverlay(this.ctx, this.width, this.height, frameData);
    } else {
      this.renderer.render(this.ctx, this.width, this.height, frameData);
    }
  }

  dispose(): void {
    if (this.scene3d) {
      this.scene3d.dispose();
      this.scene3d = null;
    }
  }
}
