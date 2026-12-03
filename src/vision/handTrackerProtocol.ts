import type { HandLandmarkerResult } from '@mediapipe/tasks-vision';

export type HandTrackerWorkerRequest =
  | { type: 'init'; maxHands: number }
  | { type: 'frame'; bitmap: ImageBitmap; timestampMs: number }
  | { type: 'set-hands'; maxHands: number };

export type HandTrackerWorkerResponse =
  | { type: 'ready' }
  | { type: 'result'; timestampMs: number; width: number; height: number; result: HandLandmarkerResult }
  | { type: 'frame-error'; message: string }
  | { type: 'init-error'; message: string };
