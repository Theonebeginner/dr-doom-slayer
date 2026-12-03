/**
 * One Euro Filter (Casiez, Roussel, Vogel — CHI 2012)
 * Adaptive low-pass filter tuned for normalized 0..1 coordinates with live parameter tuning.
 */

class LowPassFilter {
  private y = 0;
  private s = 0;
  private initialized = false;

  filter(value: number, alpha: number): number {
    if (!this.initialized) {
      this.y = value;
      this.s = value;
      this.initialized = true;
      return value;
    }
    const result = alpha * value + (1 - alpha) * this.s;
    this.y = value;
    this.s = result;
    return result;
  }

  lastRaw(): number {
    return this.y;
  }

  hasInitialized(): boolean {
    return this.initialized;
  }

  reset(): void {
    this.initialized = false;
    this.y = 0;
    this.s = 0;
  }
}

export class OneEuroFilter {
  private minCutoff: number;
  private beta: number;
  private readonly dCutoff: number;
  private readonly xFilter = new LowPassFilter();
  private readonly dxFilter = new LowPassFilter();
  private lastTimestamp: number | null = null;

  constructor(minCutoff = 1.6, beta = 3.2, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  setParams(minCutoff: number, beta: number): void {
    this.minCutoff = Math.max(0.2, minCutoff);
    this.beta = Math.max(0, beta);
  }

  private alpha(cutoff: number, freq: number): number {
    const te = 1.0 / freq;
    const tau = 1.0 / (2.0 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / te);
  }

  filter(value: number, timestampSec: number): number {
    let freq = 60.0;
    if (this.lastTimestamp !== null) {
      const dt = timestampSec - this.lastTimestamp;
      if (dt > 1e-4) {
        freq = 1.0 / dt;
      }
    }
    this.lastTimestamp = timestampSec;

    const dValue = this.xFilter.hasInitialized()
      ? (value - this.xFilter.lastRaw()) * freq
      : 0.0;

    const edValue = this.dxFilter.filter(dValue, this.alpha(this.dCutoff, freq));
    const cutoff = this.minCutoff + this.beta * Math.abs(edValue);
    return this.xFilter.filter(value, this.alpha(cutoff, freq));
  }

  reset(): void {
    this.xFilter.reset();
    this.dxFilter.reset();
    this.lastTimestamp = null;
  }
}

export class OneEuroFilter2D {
  private readonly fx: OneEuroFilter;
  private readonly fy: OneEuroFilter;

  constructor(minCutoff = 1.6, beta = 3.2, dCutoff = 1.0) {
    this.fx = new OneEuroFilter(minCutoff, beta, dCutoff);
    this.fy = new OneEuroFilter(minCutoff, beta, dCutoff);
  }

  setParams(minCutoff: number, beta: number): void {
    this.fx.setParams(minCutoff, beta);
    this.fy.setParams(minCutoff, beta);
  }

  filter(x: number, y: number, timestampSec: number): { x: number; y: number } {
    return {
      x: this.fx.filter(x, timestampSec),
      y: this.fy.filter(y, timestampSec),
    };
  }

  reset(): void {
    this.fx.reset();
    this.fy.reset();
  }
}
