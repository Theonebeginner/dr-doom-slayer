export interface FrameLoopCallbacks {
  onFrame: (dt: number, elapsedSec: number) => void;
  shouldUseSoftwarePacing?: () => boolean;
  scheduleSoftwareFrame?: (cb: () => void) => void;
}

export class FrameLoop {
  private rafId: number | null = null;
  private stopped = true;
  private lastFrameMs = 0;
  private elapsedRealSec = 0;

  constructor(private readonly callbacks: FrameLoopCallbacks) {}

  get elapsedSec(): number {
    return this.elapsedRealSec;
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.stopped = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick = (nowMs: number): void => {
    if (this.stopped) return;
    const rawDt = Math.max(0, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    const dt = Math.min(rawDt, 0.05);
    this.elapsedRealSec += dt;

    this.callbacks.onFrame(dt, this.elapsedRealSec);

    if (this.stopped) return;
    if (
      this.callbacks.shouldUseSoftwarePacing?.() &&
      this.callbacks.scheduleSoftwareFrame
    ) {
      this.callbacks.scheduleSoftwareFrame(() => {
        if (!this.stopped) {
          this.tick(performance.now());
        }
      });
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };
}
