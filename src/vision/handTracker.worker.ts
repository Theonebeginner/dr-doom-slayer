import { HandLandmarker } from '@mediapipe/tasks-vision';
import { createVideoHandLandmarker } from './mediapipeLoader';
import type { HandTrackerWorkerRequest, HandTrackerWorkerResponse } from './handTrackerProtocol';

interface WorkerScope {
  onmessage: ((event: MessageEvent<HandTrackerWorkerRequest>) => void) | null;
  postMessage(message: HandTrackerWorkerResponse): void;
}

const workerScope = self as unknown as WorkerScope;
let landmarker: HandLandmarker | null = null;

workerScope.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      landmarker = await createVideoHandLandmarker(data.maxHands);
      workerScope.postMessage({ type: 'ready' });
    } catch (error) {
      workerScope.postMessage({
        type: 'init-error',
        message: error instanceof Error ? error.message : String(error),
      });
    }
    return;
  }

  if (data.type === 'set-hands') {
    if (landmarker) {
      try {
        await landmarker.setOptions({ numHands: data.maxHands });
      } catch {
        // A frame may be running; the next settings update can retry.
      }
    }
    return;
  }

  if (data.type === 'frame') {
    try {
      if (!landmarker) throw new Error('Hand tracker is not ready');
      const result = landmarker.detectForVideo(data.bitmap, data.timestampMs);
      workerScope.postMessage({
        type: 'result',
        timestampMs: data.timestampMs,
        width: data.bitmap.width,
        height: data.bitmap.height,
        result,
      });
    } catch (error) {
      workerScope.postMessage({
        type: 'frame-error',
        message: error instanceof Error ? error.message : String(error),
      });
    } finally {
      data.bitmap.close();
    }
  }
};
