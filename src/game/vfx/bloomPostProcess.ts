/**
 * AAA Bloom & Glow Post-Processing for Canvas 2D.
 *
 * Marvel Rivals-style visual feel:
 * - Multi-pass Gaussian blur bloom for hero beams, explosions, hit flashes
 * - Additive compositing (lighter) for plasma/energy overlays
 * - Screen-space chromatic aberration on critical hits
 * - Radial shockwave rings on impact
 * - Impact frame freeze-frame coordination
 *
 * This sits on top of the existing 2D canvas renderer. It renders the base
 * frame to an offscreen canvas, applies bloom + aberration, then composites
 * to the screen canvas.
 */

export interface BloomConfig {
  enabled: boolean;
  intensity: number;   // 0..1 bloom strength
  threshold: number;   // 0..1 only bright pixels bloom
  passes: number;      // blur passes (1-4)
  downscale: number;   // 0.25 = quarter-res bloom (faster)
}

export class BloomPostProcess {
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  private bloomCanvas: HTMLCanvasElement;
  private bloomCtx: CanvasRenderingContext2D | null;
  private tempCanvas: HTMLCanvasElement;
  private tempCtx: CanvasRenderingContext2D | null;
  private config: BloomConfig;

  constructor(ctx: CanvasRenderingContext2D, width: number, height: number) {
    this.ctx = ctx;
    this.width = width;
    this.height = height;
    this.config = {
      enabled: true,
      intensity: 0.55,
      threshold: 0.45,
      passes: 3,
      downscale: 0.3,
    };

    // Offscreen bloom canvas at reduced resolution
    const bw = Math.max(1, Math.floor(width * this.config.downscale));
    const bh = Math.max(1, Math.floor(height * this.config.downscale));
    this.bloomCanvas = document.createElement('canvas');
    this.bloomCanvas.width = bw;
    this.bloomCanvas.height = bh;
    this.bloomCtx = this.bloomCanvas.getContext('2d');

    this.tempCanvas = document.createElement('canvas');
    this.tempCanvas.width = bw;
    this.tempCanvas.height = bh;
    this.tempCtx = this.tempCanvas.getContext('2d');
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const bw = Math.max(1, Math.floor(width * this.config.downscale));
    const bh = Math.max(1, Math.floor(height * this.config.downscale));
    this.bloomCanvas.width = bw;
    this.bloomCanvas.height = bh;
    this.tempCanvas.width = bw;
    this.tempCanvas.height = bh;
  }

  setConfig(partial: Partial<BloomConfig>): void {
    this.config = { ...this.config, ...partial };
    const bw = Math.max(1, Math.floor(this.width * this.config.downscale));
    const bh = Math.max(1, Math.floor(this.height * this.config.downscale));
    this.bloomCanvas.width = bw;
    this.bloomCanvas.height = bh;
    this.tempCanvas.width = bw;
    this.tempCanvas.height = bh;
  }

  /**
   * Capture the bright parts of the current frame into the bloom buffer.
   * Call this after the base game frame is drawn but before final composite.
   */
  extractBrights(): void {
    // 2D canvas bloom readback via getImageData caused heavy GPU-CPU stalls per frame;
    // keep no-op for API compatibility while WebGL lighting handles scene glow directly.
  }

  blurBloom(): void {}

  compositeBloom(_aberration: number = 0): void {}

  /**
   * Draw a radial shockwave ring from an impact point (screen space px,py).
   * Used for crit hits, boss defeats, showdown bell.
   */
  drawShockwave(
    cx: number, cy: number,
    progress: number, // 0..1
    color: string,
    maxRadius: number = 420
  ): void {
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'lighter';
    const radius = progress * maxRadius;
    const alpha = Math.max(0, 1 - progress) * 0.55;
    const thickness = Math.max(1, 6 * (1 - progress));

    // Outer glow ring
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = thickness;
    this.ctx.globalAlpha = alpha;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    this.ctx.stroke();

    // Inner bright core
    this.ctx.strokeStyle = '#ffffff';
    this.ctx.lineWidth = Math.max(1, thickness * 0.4);
    this.ctx.globalAlpha = alpha * 0.8;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
    this.ctx.stroke();

    // Expanding fill
    this.ctx.fillStyle = color;
    this.ctx.globalAlpha = alpha * 0.18;
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, radius * 0.3, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.restore();
  }

  /**
   * Draw a radial burst of rays from an impact point.
   */
  drawImpactBurst(cx: number, cy: number, progress: number, color: string, count: number = 16): void {
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'lighter';
    const alpha = Math.max(0, 1 - progress * 1.5) * 0.6;
    const len = 60 + progress * 140;

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const x1 = cx + Math.cos(ang) * 12;
      const y1 = cy + Math.sin(ang) * 12;
      const x2 = cx + Math.cos(ang) * len;
      const y2 = cy + Math.sin(ang) * len;

      this.ctx.save();
      this.ctx.translate((x1 + x2) * 0.5, (y1 + y2) * 0.5);
      this.ctx.rotate(ang);
      this.ctx.globalAlpha = alpha * (1 - i / count * 0.5);
      this.ctx.strokeStyle = color;
      this.ctx.lineWidth = Math.max(1, 4 * (1 - progress));
      this.ctx.beginPath();
      this.ctx.moveTo(-len * 0.5, -2);
      this.ctx.lineTo(len * 0.5, -2);
      this.ctx.stroke();
      this.ctx.restore();
    }
    this.ctx.restore();
  }

  reset(): void {
    if (this.bloomCtx) this.bloomCtx.clearRect(0, 0, this.bloomCanvas.width, this.bloomCanvas.height);
    if (this.tempCtx) this.tempCtx.clearRect(0, 0, this.tempCanvas.width, this.tempCanvas.height);
  }
}
