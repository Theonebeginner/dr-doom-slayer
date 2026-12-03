import * as THREE from 'three';

// Zero-GC scratch objects shared across 3D scene synchronization
export const _v3A = new THREE.Vector3();
export const _v3B = new THREE.Vector3();
export const _v3C = new THREE.Vector3();
export const _up = new THREE.Vector3(0, 1, 0);
export const _quat = new THREE.Quaternion();
export const _scale = new THREE.Vector3();
export const _mat4 = new THREE.Matrix4();
export const _color = new THREE.Color();
export const _flashColor = new THREE.Color(0xfef9c3);

export function detectGpuProfile(): { isSoftwareGl: boolean; isLowPowerGpu: boolean } {
  if (typeof document === 'undefined') return { isSoftwareGl: true, isLowPowerGpu: true };
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return { isSoftwareGl: true, isLowPowerGpu: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    const isLowPowerGpu = isSoftwareGl || /Intel.*(?:UHD|HD|Iris)|Mali|Adreno/i.test(gpu);
    return { isSoftwareGl, isLowPowerGpu };
  } catch {
    return { isSoftwareGl: true, isLowPowerGpu: true };
  }
}

export function detectSoftwareWebGL(): boolean {
  return detectGpuProfile().isSoftwareGl;
}

export function normToWorldAtZ(
  camera: THREE.PerspectiveCamera,
  nx: number,
  ny: number,
  worldZ: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const ndcX = nx * 2 - 1;
  const ndcY = -(ny * 2 - 1);
  _v3A.set(ndcX, ndcY, 0.5).unproject(camera);
  _v3A.sub(camera.position).normalize();
  const dist = (worldZ - camera.position.z) / (_v3A.z || -0.0001);
  out.copy(camera.position).addScaledVector(_v3A, dist);
  return out;
}

export function disposeObject3D(scene: THREE.Scene, root: THREE.Object3D): void {
  root.userData.disposed = true;
  scene.remove(root);
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      obj.skeleton.dispose();
    }
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (!m.geometry.userData.sharedAsset) {
        m.geometry.dispose();
      }
      if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
      else m.material.dispose();
    }
  });
}

export interface AdaptiveDrsState {
  scale: number;
  emaMs: number;
  lastTsMs: number;
  lastSwitchMs: number;
}

export function stepAdaptiveResolution(
  drs: AdaptiveDrsState,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  maxDprCap = 1.0
): void {
  if (isSoftwareGl || typeof performance === 'undefined') return;
  const nowMs = performance.now();
  if (drs.lastTsMs > 0) {
    const frameMs = Math.min(80, nowMs - drs.lastTsMs);
    drs.emaMs = drs.emaMs * 0.86 + frameMs * 0.14;
    if (nowMs - drs.lastSwitchMs > 650) {
      const maxDpr = Math.min(window.devicePixelRatio || 1, maxDprCap);
      if (drs.emaMs > 18.5 && drs.scale > 0.62) {
        drs.scale = Math.max(0.6, Number((drs.scale - 0.12).toFixed(2)));
        renderer.setPixelRatio(drs.scale);
        drs.lastSwitchMs = nowMs;
      } else if (drs.emaMs < 13.5 && drs.scale < maxDpr) {
        drs.scale = Math.min(maxDpr, Number((drs.scale + 0.08).toFixed(2)));
        renderer.setPixelRatio(drs.scale);
        drs.lastSwitchMs = nowMs;
      }
    }
  }
  drs.lastTsMs = nowMs;
}
