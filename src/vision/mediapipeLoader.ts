import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import type { DetectedHandFrame, HandednessLabel } from './gestureEngine';

const WASM_ROOTS = [
  '/mediapipe/wasm',
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm',
  'https://unpkg.com/@mediapipe/tasks-vision@1.2.3/wasm',
];
const LOCAL_MODEL_URL = '/mediapipe/hand_landmarker.task';
const CDN_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

function isPermissionError(err: unknown): boolean {
  const name = err instanceof Error ? err.name.toLowerCase() : '';
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    name === 'notallowederror' ||
    name === 'permissiondeniederror' ||
    name === 'securityerror' ||
    msg.includes('permission denied') ||
    msg.includes('notallowed')
  );
}

export async function acquireCameraStream(): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        facingMode: { ideal: 'user' },
        frameRate: { ideal: 30 },
      },
      audio: false,
    });
  } catch (primaryErr) {
    if (isPermissionError(primaryErr)) throw primaryErr;
    try {
      return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    } catch (fallbackErr) {
      if (isPermissionError(fallbackErr)) throw fallbackErr;
      if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
        for (const dev of devices) {
          if (dev.kind === 'videoinput' && dev.deviceId) {
            try {
              return await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: dev.deviceId } },
                audio: false,
              });
            } catch {
              // Try remaining camera devices
            }
          }
        }
      }
      throw fallbackErr;
    }
  }
}

export async function attachHiddenVideoElement(stream: MediaStream): Promise<HTMLVideoElement> {
  const video = document.createElement('video');
  video.srcObject = stream;
  video.autoplay = true;
  video.playsInline = true;
  video.muted = true;
  video.setAttribute('playsinline', 'true');
  video.style.position = 'fixed';
  video.style.left = '-9999px';
  video.style.top = '0';
  video.style.width = '320px';
  video.style.height = '240px';
  video.style.opacity = '0.001';
  video.style.pointerEvents = 'none';
  video.style.zIndex = '-1';
  document.body.appendChild(video);

  await video.play();
  await new Promise<void>((resolve) => {
    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      resolve();
      return;
    }
    const onReady = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        cleanup();
        resolve();
      }
    };
    const timer = window.setTimeout(() => { cleanup(); resolve(); }, 3000);
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('playing', onReady);
      video.removeEventListener('resize', onReady);
    };
    video.addEventListener('loadeddata', onReady);
    video.addEventListener('playing', onReady);
    video.addEventListener('resize', onReady);
  });
  return video;
}

export function selectWasmModuleModes(inWorker: boolean): boolean[] {
  return inWorker ? [true, false] : [false];
}

function isWorkerEnvironment(): boolean {
  return typeof document === 'undefined' && typeof (globalThis as { importScripts?: unknown }).importScripts === 'function';
}

async function resolveModelUrls(): Promise<string[]> {
  if (typeof fetch === 'function') {
    try {
      const head = await fetch(LOCAL_MODEL_URL, { method: 'HEAD' });
      if (head.ok) {
        return [LOCAL_MODEL_URL, CDN_MODEL_URL];
      }
    } catch {
      // Local model unavailable; fall through to remote CDN
    }
  }
  return [CDN_MODEL_URL];
}

async function tryInitWithDelegate(
  vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>,
  modelAssetPath: string,
  maxHands: number
): Promise<HandLandmarker> {
  try {
    return await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numHands: maxHands,
      minHandDetectionConfidence: 0.30,
      minHandPresenceConfidence: 0.30,
      minTrackingConfidence: 0.30,
    });
  } catch {
    return await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: maxHands,
      minHandDetectionConfidence: 0.30,
      minHandPresenceConfidence: 0.30,
      minTrackingConfidence: 0.30,
    });
  }
}

export async function createVideoHandLandmarker(maxHands: number): Promise<HandLandmarker> {
  // Vite bundles Web Workers as ES modules ({ type: 'module' }), where MediaPipe must load
  // vision_wasm_module_internal.js (useModule=true) so globalThis.ModuleFactory is set.
  // On the main thread (<script> tag), useModule=false must be used instead.
  const moduleModes = selectWasmModuleModes(isWorkerEnvironment());
  const modelUrls = await resolveModelUrls();
  let lastErr: unknown = null;

  for (const root of WASM_ROOTS) {
    for (const useModule of moduleModes) {
      let vision: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
      try {
        vision = await FilesetResolver.forVisionTasks(root, useModule);
      } catch (err) {
        lastErr = err;
        continue;
      }
      for (const modelUrl of modelUrls) {
        try {
          return await tryInitWithDelegate(vision, modelUrl, maxHands);
        } catch (err) {
          lastErr = err;
        }
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('Failed to load vision WASM files');
}

export function sampleFrameLuminance(
  video: HTMLVideoElement,
  lumaCtx: CanvasRenderingContext2D | null,
  fallback: number
): number {
  if (!lumaCtx) return fallback;
  try {
    lumaCtx.drawImage(video, 0, 0, 32, 24);
    const data = lumaCtx.getImageData(0, 0, 32, 24).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    return sum / (32 * 24 * 255);
  } catch {
    return fallback;
  }
}

export function extractDetectedHandFrames(
  result: ReturnType<HandLandmarker['detectForVideo']>,
  videoWidth: number,
  videoHeight: number
): DetectedHandFrame[] {
  const detected: DetectedHandFrame[] = [];
  const landmarksList = result.landmarks ?? [];
  const worldLandmarksList = result.worldLandmarks ?? [];
  const handednessList = result.handedness ?? result.handednesses ?? [];
  const aspectRatio = videoHeight > 0 ? videoWidth / videoHeight : 4 / 3;

  for (let i = 0; i < landmarksList.length; i++) {
    const lm = landmarksList[i];
    if (!lm || lm.length < 21) continue;
    const cat = handednessList[i]?.[0];
    const rawLabel = cat?.categoryName === 'Left' ? 'Left' : 'Right';
    detected.push({
      landmarks: lm,
      worldLandmarks: worldLandmarksList[i],
      aspectRatio,
      // The analysis frame is not mirrored; MediaPipe's label already refers to
      // the person's actual hand. Mirroring is applied only to the aim coordinate.
      handedness: rawLabel,
      confidence: cat?.score ?? 0.85,
    });
  }
  return detected;
}

export function mapWebcamErrorMessage(
  err: unknown,
  stage: 'camera' | 'model' = 'camera'
): { status: 'denied' | 'error'; message: string } {
  const name = err instanceof Error ? err.name.toLowerCase() : '';
  const msg = err instanceof Error ? err.message : String(err);
  const lower = `${name} ${msg.toLowerCase()}`;

  if (stage === 'model') {
    return {
      status: 'error',
      message: `Webcam connected, but hand-tracking model failed to load (${msg || name}). Check internet access for first-time model download, or use Mouse mode.`,
    };
  }
  if (isPermissionError(err) || lower.includes('denied') || lower.includes('permission')) {
    return {
      status: 'denied',
      message: 'Camera permission blocked. Allow camera access in browser/Windows Privacy settings, or use Mouse mode.',
    };
  }
  if (
    name === 'notreadableerror' ||
    name === 'trackstarterror' ||
    lower.includes('could not start video source') ||
    lower.includes('in use')
  ) {
    return {
      status: 'error',
      message: 'Webcam is already in use by another app or blocked by Windows Camera privacy. Close other camera apps or play in Mouse mode.',
    };
  }
  if (
    name === 'notfounderror' ||
    name === 'devicesnotfounderror' ||
    lower.includes('notfound') ||
    lower.includes('requested device not found')
  ) {
    return {
      status: 'error',
      message: 'No accessible webcam found on this device. Check camera connection/Windows privacy, or use Mouse mode.',
    };
  }
  return {
    status: 'error',
    message: `Camera vision failed to start (${msg || name}). You can play in Mouse mode.`,
  };
}
