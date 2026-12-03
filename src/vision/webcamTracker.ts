import type { HandLandmarker } from '@mediapipe/tasks-vision';
import {
  selectPrimaryHands,
  SingleHandGestureTracker,
  type HandGestureOutput,
} from './gestureEngine';
import {
  acquireCameraStream,
  attachHiddenVideoElement,
  createVideoHandLandmarker,
  extractDetectedHandFrames,
  mapWebcamErrorMessage,
  sampleFrameLuminance,
} from './mediapipeLoader';
import type { HandTrackerWorkerResponse } from './handTrackerProtocol';

export type TrackerStatus = 'idle' | 'initializing' | 'ready' | 'denied' | 'error';

export interface WebcamSnapshot {
  status: TrackerStatus;
  errorMessage: string | null;
  brightness: number;
  confidence: number;
  primaryHand: HandGestureOutput | null;
  secondaryHand: HandGestureOutput | null;
  activeHandsCount: number;
}

export class WebcamHandTracker {
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private landmarker: HandLandmarker | null = null;
  private worker: Worker | null = null;
  private workerInferenceInFlight = false;
  private workerInFlightStartedAtMs = 0;
  private status: TrackerStatus = 'idle';
  private errorMessage: string | null = null;
  private maxHands = 1;
  private sensitivity = 1.0;
  private allowQuickDraw = false;
  private mirrorWebcam = true;
  private oneEuroMinCutoff = 1.6;
  private oneEuroBeta = 3.2;
  private gestureDebounceFrames = 1;

  private readonly trackerA = new SingleHandGestureTracker();
  private readonly trackerB = new SingleHandGestureTracker();

  private brightness = 0.5;
  private lastInferTimeMs = 0;
  private lastMediaPipeTsMs = 0;
  private lastVideoTime = -1;
  private lumaCanvas: HTMLCanvasElement | null = null;
  private lumaCtx: CanvasRenderingContext2D | null = null;
  private analysisCanvas: HTMLCanvasElement | null = null;
  private analysisCtx: CanvasRenderingContext2D | null = null;
  private lumaFrameCounter = 0;

  private latestPrimary: HandGestureOutput | null = null;
  private latestSecondary: HandGestureOutput | null = null;
  private pendingWorkerSnapshot: WebcamSnapshot | null = null;

  getStatus(): TrackerStatus { return this.status; }
  getErrorMessage(): string | null { return this.errorMessage; }
  getStream(): MediaStream | null { return this.stream; }

  setOptions(opts: {
    maxHands?: number;
    sensitivity?: number;
    allowQuickDraw?: boolean;
    mirrorWebcam?: boolean;
    oneEuroMinCutoff?: number;
    oneEuroBeta?: number;
    gestureDebounceFrames?: number;
  }): void {
    if (opts.sensitivity !== undefined) this.sensitivity = opts.sensitivity;
    if (opts.allowQuickDraw !== undefined) this.allowQuickDraw = opts.allowQuickDraw;
    if (opts.mirrorWebcam !== undefined) this.mirrorWebcam = opts.mirrorWebcam;
    if (opts.oneEuroMinCutoff !== undefined) this.oneEuroMinCutoff = opts.oneEuroMinCutoff;
    if (opts.oneEuroBeta !== undefined) this.oneEuroBeta = opts.oneEuroBeta;
    if (opts.gestureDebounceFrames !== undefined) this.gestureDebounceFrames = opts.gestureDebounceFrames;
    if (opts.maxHands !== undefined && opts.maxHands !== this.maxHands) {
      this.maxHands = opts.maxHands;
      if (this.worker) {
        try {
          this.worker.postMessage({ type: 'set-hands', maxHands: this.maxHands });
        } catch {
          // Ignore if the worker is stopping.
        }
      } else if (this.landmarker) {
        try {
          void Promise.resolve(this.landmarker.setOptions({ numHands: this.maxHands })).catch(() => {});
        } catch {
          // Ignore if landmarker is mid-frame
        }
      }
    }
  }

  resetPresenceTimers(): void {
    this.pendingWorkerSnapshot = null;
    this.trackerA.resetPresenceTimers();
    this.trackerB.resetPresenceTimers();
    if (this.latestPrimary) {
      this.latestPrimary = { ...this.latestPrimary, missingDuration: 0, shouldAutoPause: false, quickDrawPrimed: false };
    }
    if (this.latestSecondary) {
      this.latestSecondary = { ...this.latestSecondary, missingDuration: 0, shouldAutoPause: false, quickDrawPrimed: false };
    }
  }

  async start(maxHands = 1): Promise<boolean> {
    if (this.status === 'ready') {
      this.setOptions({ maxHands });
      return true;
    }
    if (this.status === 'initializing') return false;

    this.maxHands = maxHands;
    this.pendingWorkerSnapshot = null;
    this.workerInferenceInFlight = false;
    this.status = 'initializing';
    this.errorMessage = null;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.status = 'error';
      this.errorMessage = 'Webcam API is unavailable in this browser context. Using Mouse mode.';
      return false;
    }

    let stage: 'camera' | 'model' = 'camera';
    try {
      this.stream = await acquireCameraStream();
      this.video = await attachHiddenVideoElement(this.stream);

      this.lumaCanvas = document.createElement('canvas');
      this.lumaCanvas.width = 32;
      this.lumaCanvas.height = 24;
      this.lumaCtx = this.lumaCanvas.getContext('2d', { willReadFrequently: true });

      stage = 'model';
      if (typeof Worker === 'function' && typeof createImageBitmap === 'function') {
        try {
          await this.startWorker(this.maxHands);
        } catch {
          this.worker?.terminate();
          this.worker = null;
          this.workerInferenceInFlight = false;
          this.landmarker = await createVideoHandLandmarker(this.maxHands);
        }
      } else {
        this.landmarker = await createVideoHandLandmarker(this.maxHands);
      }
      this.trackerA.reset();
      this.trackerB.reset();
      this.lastVideoTime = -1;
      this.lastInferTimeMs = 0;
      this.status = 'ready';
      return true;
    } catch (err) {
      const mapped = mapWebcamErrorMessage(err, stage);
      this.status = mapped.status;
      this.errorMessage = mapped.message;
      this.stop(true);
      return false;
    }
  }

  stop(preserveErrorStatus = false): void {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      this.video.parentNode?.removeChild(this.video);
      this.video = null;
    }
    if (this.landmarker) {
      try { this.landmarker.close(); } catch { /* Ignore */ }
      this.landmarker = null;
    }
    this.worker?.terminate();
    this.worker = null;
    this.workerInferenceInFlight = false;
    this.workerInFlightStartedAtMs = 0;
    this.lastVideoTime = -1;
    this.pendingWorkerSnapshot = null;
    this.lumaCanvas = null;
    this.lumaCtx = null;
    this.analysisCanvas = null;
    this.analysisCtx = null;
    this.latestPrimary = null;
    this.latestSecondary = null;
    if (!preserveErrorStatus && (this.status === 'ready' || this.status === 'initializing')) {
      this.status = 'idle';
    }
  }

  getLatestSnapshot(): WebcamSnapshot {
    return this.buildSnapshot(false);
  }

  private buildSnapshot(includeEvents: boolean): WebcamSnapshot {
    const makeHand = (hand: HandGestureOutput | null) => hand
      ? {
          ...hand,
          justFired: includeEvents && hand.justFired,
          justReloaded: includeEvents && hand.justReloaded,
          justQuickDrew: includeEvents && hand.justQuickDrew,
          justSelectedPower: includeEvents ? hand.justSelectedPower ?? null : null,
        }
      : null;
    return {
      status: this.status,
      errorMessage: this.errorMessage,
      brightness: this.brightness,
      confidence: this.latestPrimary?.confidence ?? 0,
      primaryHand: makeHand(this.latestPrimary),
      secondaryHand: makeHand(this.latestSecondary),
      activeHandsCount: (this.latestPrimary?.detected ? 1 : 0) + (this.latestSecondary?.detected ? 1 : 0),
    };
  }

  poll(): WebcamSnapshot {
    if (this.worker && this.pendingWorkerSnapshot) {
      const pending = this.pendingWorkerSnapshot;
      this.pendingWorkerSnapshot = null;
      return pending;
    }
    if (this.status !== 'ready' || !this.video || (!this.landmarker && !this.worker)) {
      return this.getLatestSnapshot();
    }

    const nowMs = performance.now();
    const videoReady = this.video.readyState >= 2 && this.video.videoWidth > 0 && this.video.videoHeight > 0;
    if (this.worker && this.workerInferenceInFlight) {
      if (nowMs - this.workerInFlightStartedAtMs > 1200) {
        this.workerInferenceInFlight = false;
      } else {
        return this.getLatestSnapshot();
      }
    }
    if (!videoReady) return this.getLatestSnapshot();
    const shouldInfer = videoReady && nowMs - this.lastInferTimeMs >= 16 && this.video.currentTime !== this.lastVideoTime;
    if (!shouldInfer) return this.getLatestSnapshot();

    this.lastInferTimeMs = nowMs;
    this.lastVideoTime = this.video.currentTime;

    const tsMs = Math.max(Math.floor(nowMs), this.lastMediaPipeTsMs + 1);
    this.lastMediaPipeTsMs = tsMs;

    this.lumaFrameCounter += 1;
    if (this.lumaFrameCounter % 8 === 0) {
      this.brightness = sampleFrameLuminance(this.video, this.lumaCtx, this.brightness);
    }

    if (this.worker) {
      const worker = this.worker;
      this.workerInferenceInFlight = true;
      this.workerInFlightStartedAtMs = nowMs;
      void this.captureAnalysisBitmap(this.video).then((bitmap) => {
        if (this.worker !== worker || this.status !== 'ready') {
          bitmap.close();
          return;
        }
        try {
          worker.postMessage({ type: 'frame', bitmap, timestampMs: tsMs }, [bitmap]);
        } catch {
          bitmap.close();
          this.workerInferenceInFlight = false;
        }
      }).catch(() => {
        if (this.worker === worker) this.workerInferenceInFlight = false;
      });
      return this.getLatestSnapshot();
    }

    if (!this.landmarker) return this.getLatestSnapshot();

    let result;
    try {
      result = this.landmarker.detectForVideo(this.video, tsMs);
    } catch {
      return this.getLatestSnapshot();
    }

    this.updateFromResult(result, this.video.videoWidth, this.video.videoHeight, tsMs);

    return {
      status: this.status,
      errorMessage: this.errorMessage,
      brightness: this.brightness,
      confidence: this.latestPrimary?.confidence ?? 0,
      primaryHand: this.latestPrimary,
      secondaryHand: this.latestSecondary,
      activeHandsCount: (this.latestPrimary?.detected ? 1 : 0) + (this.latestSecondary?.detected ? 1 : 0),
    };
  }

  private async captureAnalysisBitmap(video: HTMLVideoElement): Promise<ImageBitmap> {
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const targetW = Math.min(vw, 480);
    const targetH = Math.max(240, Math.round((vh * targetW) / vw));

    // In dim indoor light, boost gain & contrast on a tiny offscreen canvas so MediaPipe holds lock
    if (this.brightness < 0.34 && typeof document !== 'undefined') {
      if (!this.analysisCanvas) {
        this.analysisCanvas = document.createElement('canvas');
        this.analysisCtx = this.analysisCanvas.getContext('2d');
      }
      if (this.analysisCtx) {
        if (this.analysisCanvas.width !== targetW || this.analysisCanvas.height !== targetH) {
          this.analysisCanvas.width = targetW;
          this.analysisCanvas.height = targetH;
        }
        const gain = this.brightness < 0.2 ? 1.55 : 1.35;
        this.analysisCtx.filter = `brightness(${gain}) contrast(1.18)`;
        this.analysisCtx.drawImage(video, 0, 0, targetW, targetH);
        this.analysisCtx.filter = 'none';
        return createImageBitmap(this.analysisCanvas);
      }
    }

    if (vw > 512) {
      try {
        return await createImageBitmap(video, {
          resizeWidth: targetW,
          resizeHeight: targetH,
          resizeQuality: 'low',
        });
      } catch {
        // Fallback for older implementations without resize options
      }
    }
    return createImageBitmap(video);
  }

  private async startWorker(maxHands: number): Promise<void> {
    let worker: Worker;
    try {
      worker = new Worker(new URL('./handTracker.worker.ts', import.meta.url), { type: 'module' });
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      error.name = 'WorkerStartupError';
      throw error;
    }
    this.worker = worker;

    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
      };
      const onMessage = (event: MessageEvent<HandTrackerWorkerResponse>) => {
        if (event.data.type === 'ready') {
          cleanup();
          worker.addEventListener('message', this.handleWorkerMessage);
          worker.addEventListener('error', () => {
            if (this.worker !== worker) return;
            this.workerInferenceInFlight = false;
            this.status = 'error';
            this.errorMessage = 'Hand-tracking analysis stopped unexpectedly. Restart webcam or use Mouse mode.';
            this.stop(true);
          });
          resolve();
        } else if (event.data.type === 'init-error') {
          cleanup();
          reject(new Error(event.data.message));
        }
      };
      const onError = (event: ErrorEvent) => {
        cleanup();
        const error = new Error(event.message || 'Hand-tracking worker failed to start');
        error.name = 'WorkerStartupError';
        reject(error);
      };

      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      worker.postMessage({ type: 'init', maxHands });
    });
  }

  private handleWorkerMessage = (event: MessageEvent<HandTrackerWorkerResponse>): void => {
    const response = event.data;
    if (response.type === 'frame-error') {
      this.workerInferenceInFlight = false;
      this.errorMessage = `Hand tracking skipped a frame (${response.message}).`;
      return;
    }
    if (response.type !== 'result') return;

    this.workerInferenceInFlight = false;
    this.errorMessage = null;
    this.updateFromResult(response.result, response.width, response.height, response.timestampMs);
    const nextSnapshot = this.buildSnapshot(true);
    if (this.pendingWorkerSnapshot) {
      for (const key of ['justFired', 'justReloaded', 'justQuickDrew'] as const) {
        if (nextSnapshot.primaryHand && this.pendingWorkerSnapshot.primaryHand?.[key]) {
          nextSnapshot.primaryHand[key] = true;
        }
        if (nextSnapshot.secondaryHand && this.pendingWorkerSnapshot.secondaryHand?.[key]) {
          nextSnapshot.secondaryHand[key] = true;
        }
      }
      if (nextSnapshot.primaryHand && this.pendingWorkerSnapshot.primaryHand?.justSelectedPower != null) {
        nextSnapshot.primaryHand.justSelectedPower = this.pendingWorkerSnapshot.primaryHand.justSelectedPower;
      }
      if (nextSnapshot.secondaryHand && this.pendingWorkerSnapshot.secondaryHand?.justSelectedPower != null) {
        nextSnapshot.secondaryHand.justSelectedPower = this.pendingWorkerSnapshot.secondaryHand.justSelectedPower;
      }
    }
    this.pendingWorkerSnapshot = nextSnapshot;
  };

  private updateFromResult(
    result: ReturnType<HandLandmarker['detectForVideo']>,
    width: number,
    height: number,
    timestampMs: number
  ): void {
    const detected = extractDetectedHandFrames(result, width, height);
    const selected = selectPrimaryHands(detected, this.maxHands);
    const opts = {
      sensitivity: this.sensitivity,
      allowQuickDraw: this.allowQuickDraw,
      mirrorX: this.mirrorWebcam,
      minCutoff: this.oneEuroMinCutoff,
      beta: this.oneEuroBeta,
      debounceFrames: this.gestureDebounceFrames,
    };

    this.latestPrimary = this.trackerA.update(selected[0] ?? null, timestampMs / 1000, opts);
    this.latestSecondary = this.maxHands > 1 ? this.trackerB.update(selected[1] ?? null, timestampMs / 1000, opts) : null;
  }
}
