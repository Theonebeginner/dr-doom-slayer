import type { GameMode, UserSettings } from '../types/settings';
import type { HandednessLabel } from '../vision/gestureEngine';
import type { WebcamSnapshot } from '../vision/webcamTracker';
import {
  resolveMouseFrameInput,
  resolveWebcamFrameInput,
  type ResolvedFrameInput,
} from './aimResolver';
import type { AimPoint, GameState } from './types';

export interface InputCallbacks {
  getGameState: () => GameState;
  getMode: () => GameMode;
  getSettings: () => UserSettings;
  isUsingWebcam: () => boolean;
  isModalOpen?: () => boolean;
  isQuickDrawWindowActive: () => boolean;
  getPageBounds: () => { x: number; y: number; w: number; h: number };
  onUnlockAudio: () => void;
  onFire: (handIndex: number, x: number, y: number) => void;
  onPowerSelect: (slot: number) => void;
  onReload: () => void;
  onQuickDraw: (source: 'key' | 'webcam') => void;
  onPause: (reason?: string | null) => void;
  onResume: () => void;
  onResize: () => void;
}

export class InputController {
  readonly keysPressed = new Set<string>();
  aimPoints: AimPoint[] = [
    { x: 0.5, y: 0.5, detected: true, predicted: false, recoil: 0, trail: [], shadowLandmarks: null },
  ];

  mouseNormX = 0.5;
  mouseNormY = 0.5;
  mouseEraserHeld = false;
  mouseEraserTimer = 0;
  mouseEraserCooldown = 0;
  activeHandSide: HandednessLabel = 'Right';
  resumeGraceTimer = 0;
  autoResumeHandTimer = 0;

  private resizeObserver: ResizeObserver | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly callbacks: InputCallbacks
  ) {}

  bind(): void {
    window.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.callbacks.onResize());
      this.resizeObserver.observe(this.canvas);
    } else {
      window.addEventListener('resize', this.callbacks.onResize);
    }
  }

  destroy(): void {
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    } else {
      window.removeEventListener('resize', this.callbacks.onResize);
    }
  }

  resetForRun(mode: GameMode): void {
    this.mouseEraserHeld = false;
    this.mouseEraserTimer = 0;
    this.mouseEraserCooldown = 0;
    this.keysPressed.clear();
    this.resumeGraceTimer = 2.0;
    this.autoResumeHandTimer = 0;
    this.aimPoints =
      mode === 'dual'
        ? [
            { x: 0.42, y: 0.5, detected: true, predicted: false, recoil: 0, trail: [], shadowLandmarks: null },
            { x: 0.58, y: 0.5, detected: true, predicted: false, recoil: 0, trail: [], shadowLandmarks: null },
          ]
        : [
            { x: 0.5, y: 0.5, detected: true, predicted: false, recoil: 0, trail: [], shadowLandmarks: null },
          ];
  }

  clearTransientInputs(): void {
    this.keysPressed.clear();
    this.mouseEraserHeld = false;
    this.autoResumeHandTimer = 0;
  }

  checkPausedAutoResume(
    dt: number,
    autoPausedReason: string | null,
    webcamSnap: WebcamSnapshot
  ): void {
    if (
      autoPausedReason?.startsWith('Hand left camera') &&
      this.callbacks.getSettings().inputMode === 'webcam' &&
      webcamSnap.status === 'ready' &&
      webcamSnap.primaryHand?.detected &&
      !webcamSnap.primaryHand.predicted
    ) {
      this.autoResumeHandTimer += dt;
      if (this.autoResumeHandTimer >= 0.25) {
        this.callbacks.onResume();
      }
    } else {
      this.autoResumeHandTimer = 0;
    }
  }

  resolveFrameInput(dt: number, webcamSnap: WebcamSnapshot): ResolvedFrameInput | null {
    if (this.resumeGraceTimer > 0) {
      this.resumeGraceTimer = Math.max(0, this.resumeGraceTimer - dt);
    }

    const settings = this.callbacks.getSettings();
    const mode = this.callbacks.getMode();
    if (settings.inputMode === 'webcam' && webcamSnap.status === 'ready') {
      return resolveWebcamFrameInput(
        dt,
        mode,
        settings,
        webcamSnap,
        this.aimPoints,
        this.resumeGraceTimer,
        this.callbacks.isQuickDrawWindowActive(),
        {
          onHandSideChange: (side) => {
            this.activeHandSide = side;
          },
          onPowerSelect: (slot) => this.callbacks.onPowerSelect(slot),
          onReload: () => this.callbacks.onReload(),
          onQuickDraw: () => this.callbacks.onQuickDraw('webcam'),
          onFire: (i, x, y) => this.callbacks.onFire(i, x, y),
          onAutoPause: (reason) => this.callbacks.onPause(reason),
        }
      );
    }

    const shield = {
      held: this.mouseEraserHeld,
      timer: this.mouseEraserTimer,
      cooldown: this.mouseEraserCooldown,
    };
    const res = resolveMouseFrameInput(
      dt,
      mode,
      this.mouseNormX,
      this.mouseNormY,
      this.keysPressed,
      this.aimPoints,
      shield
    );
    this.mouseEraserHeld = shield.held;
    this.mouseEraserTimer = shield.timer;
    this.mouseEraserCooldown = shield.cooldown;
    return res;
  }

  getDrawInputSnapshot(webcamSnap: WebcamSnapshot | null): {
    eraserActive: boolean;
    handMissing: boolean;
    handHolstered: boolean;
  } {
    const usingWebcam = this.callbacks.isUsingWebcam();
    const primaryAim = this.aimPoints[0];
    const handMissing = usingWebcam && !primaryAim.detected;
    const eraserActive = usingWebcam
      ? Boolean(webcamSnap?.primaryHand?.eraserActive)
      : this.mouseEraserHeld && this.mouseEraserCooldown <= 0;
    const handHolstered = usingWebcam
      ? !primaryAim.detected
      : this.keysPressed.has('KeyQ') || this.mouseNormY >= 0.84;
    return { eraserActive, handMissing, handHolstered };
  }

  private screenToPageNorm(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const b = this.callbacks.getPageBounds();
    const nx = (localX - b.x) / Math.max(1, b.w);
    const ny = (localY - b.y) / Math.max(1, b.h);
    return {
      x: Math.max(0, Math.min(1, nx)),
      y: Math.max(0, Math.min(1, ny)),
    };
  }

  private onMouseMove = (e: MouseEvent): void => {
    const norm = this.screenToPageNorm(e.clientX, e.clientY);
    this.mouseNormX = norm.x;
    this.mouseNormY = norm.y;
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.callbacks.onUnlockAudio();
    if (this.callbacks.isModalOpen?.() || this.callbacks.getGameState() !== 'playing') return;
    const norm = this.screenToPageNorm(e.clientX, e.clientY);
    this.mouseNormX = norm.x;
    this.mouseNormY = norm.y;

    const usingWebcam = this.callbacks.isUsingWebcam();
    if (e.button === 2) {
      this.mouseEraserHeld = true;
      return;
    }
    if (e.button === 0) {
      const fireX = usingWebcam && this.aimPoints[0] ? this.aimPoints[0].x : norm.x;
      const fireY = usingWebcam && this.aimPoints[0] ? this.aimPoints[0].y : norm.y;
      this.callbacks.onFire(0, fireX, fireY);
      if (this.callbacks.getMode() === 'dual') {
        const secondX =
          usingWebcam && this.aimPoints[1] ? this.aimPoints[1].x : Math.min(0.95, fireX + 0.08);
        const secondY = usingWebcam && this.aimPoints[1] ? this.aimPoints[1].y : fireY;
        this.callbacks.onFire(1, secondX, secondY);
      }
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) this.mouseEraserHeld = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.callbacks.getGameState() === 'playing') e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    this.callbacks.onUnlockAudio();
    if (this.callbacks.isModalOpen?.()) return;
    const code = e.code;
    this.keysPressed.add(code);

    const state = this.callbacks.getGameState();
    if (state === 'playing') {
      if (code === 'Escape' || code === 'KeyP') {
        e.preventDefault();
        this.callbacks.onPause(null);
      } else if (code === 'KeyR') {
        e.preventDefault();
        this.callbacks.onReload();
      } else if (code === 'Space') {
        e.preventDefault();
        this.mouseEraserHeld = true;
      } else if (/^(Digit|Numpad)[1-5]$/.test(code)) {
        e.preventDefault();
        this.callbacks.onPowerSelect(Number(code.slice(-1)));
      }
    } else if (state === 'paused' && (code === 'Escape' || code === 'KeyP')) {
      e.preventDefault();
      this.callbacks.onResume();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
    if (e.code === 'Space') this.mouseEraserHeld = false;
    if (
      e.code === 'KeyQ' &&
      this.callbacks.getGameState() === 'playing' &&
      this.callbacks.isQuickDrawWindowActive()
    ) {
      this.callbacks.onQuickDraw('key');
    }
  };

  private onWindowBlur = (): void => {
    this.keysPressed.clear();
    this.mouseEraserHeld = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysPressed.clear();
      this.mouseEraserHeld = false;
    }
  };
}
