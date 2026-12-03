import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { GlbClipController } from './clipController';
import {
  ASSET_META,
  attachHumanoidSkinWeights,
  buildSkeletonHierarchy,
  getModelFileName,
  markSharedResources,
  type CharacterBones,
  type ModelAssetId,
} from './skinRigging';

export type { CharacterBones, ModelAssetId };

interface CachedModelProto {
  group: THREE.Group;
  animations: THREE.AnimationClip[];
  nativeRigged: boolean;
}

const loader = new GLTFLoader();
const prototypeCache = new Map<ModelAssetId, Promise<CachedModelProto | null>>();
const resolvedPrototypeCache = new Map<ModelAssetId, CachedModelProto>();

function getModelUrl(id: ModelAssetId): string {
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  const fileName = getModelFileName(id);
  return `${base}models/${fileName}.glb`;
}

const pendingStore = globalThis as unknown as { __pendingGlbLoads?: number };
const bumpPendingGlb = (delta: number): void => {
  pendingStore.__pendingGlbLoads = Math.max(0, (pendingStore.__pendingGlbLoads ?? 0) + delta);
};

function loadModelProtoInternal(id: ModelAssetId): Promise<CachedModelProto | null> {
  const cached = prototypeCache.get(id);
  if (cached) return cached;

  const meta = ASSET_META[id];
  bumpPendingGlb(1);
  const promise = loader
    .loadAsync(getModelUrl(id))
    .then((gltf) => {
      const sceneRoot = gltf.scene;
      sceneRoot.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(sceneRoot);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const animations = gltf.animations ?? [];
      let hasSkinned = false;
      sceneRoot.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh) hasSkinned = true;
      });

      if (hasSkinned || animations.length > 0) {
        const normGroup = new THREE.Group();
        normGroup.name = `proto_${id}`;
        const scale =
          meta.anchor === 'bottom'
            ? 1 / Math.max(0.001, size.y)
            : 1 / Math.max(0.001, Math.max(size.x, size.y, size.z));
        sceneRoot.scale.multiplyScalar(scale);
        const shiftY = meta.anchor === 'bottom' ? -box.min.y : -center.y;
        sceneRoot.position.set(-center.x * scale, shiftY * scale, -center.z * scale);
        normGroup.add(sceneRoot);
        markSharedResources(normGroup);
        normGroup.updateMatrixWorld(true);
        const out = { group: normGroup, animations, nativeRigged: true };
        resolvedPrototypeCache.set(id, out);
        return out;
      }

      if (meta.anchor === 'bottom') {
        const scale = 1 / Math.max(0.001, size.y);
        const shiftM = new THREE.Matrix4().makeTranslation(-center.x, -box.min.y, -center.z);
        const scaleM = new THREE.Matrix4().makeScale(scale, scale, scale);
        const normM = new THREE.Matrix4().multiplyMatrices(scaleM, shiftM);

        const normGroup = new THREE.Group();
        normGroup.name = `proto_${id}`;

        sceneRoot.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const bakedM = new THREE.Matrix4().multiplyMatrices(normM, obj.matrixWorld);
          const geo = obj.geometry;
          geo.applyMatrix4(bakedM);
          attachHumanoidSkinWeights(
            geo,
            id === 'hulk' || id === 'doctor_doom',
            id === 'doctor_doom' || id === 'scarlet_witch' || id === 'strange'
          );

          const flatMesh = new THREE.Mesh(geo, obj.material);
          flatMesh.name = obj.name;
          normGroup.add(flatMesh);
        });

        markSharedResources(normGroup);
        normGroup.updateMatrixWorld(true);
        const out = { group: normGroup, animations: [], nativeRigged: false };
        resolvedPrototypeCache.set(id, out);
        return out;
      }

      sceneRoot.position.set(-center.x, -center.y, -center.z);
      const normGroup = new THREE.Group();
      normGroup.name = `proto_${id}`;
      normGroup.add(sceneRoot);

      const denom = Math.max(0.001, Math.max(size.x, size.y, size.z));
      normGroup.scale.setScalar(1 / denom);

      markSharedResources(normGroup);
      normGroup.updateMatrixWorld(true);
      const out = { group: normGroup, animations: [], nativeRigged: false };
      resolvedPrototypeCache.set(id, out);
      return out;
    })
    .catch((err) => {
      console.warn(`[gltfAssets] Failed to load model "${id}":`, err);
      prototypeCache.delete(id);
      return null;
    })
    .finally(() => {
      bumpPendingGlb(-1);
    });

  prototypeCache.set(id, promise);
  return promise;
}

export async function loadMiniaturePrototype(id: ModelAssetId): Promise<THREE.Group | null> {
  const proto = await loadModelProtoInternal(id);
  return proto ? proto.group : null;
}

export function preloadAllMiniatureModels(): void {
  preloadAndWarmAllMiniatures(null, null, null, () => false);
}

const ALL_PRELOAD_ORDER: ModelAssetId[] = [
  'doctor_doom',
  'thor_odin',
  'hulk',
  'stone',
  'loki',
  'tony_stark',
  'strange',
  'chakra',
  'captain_marvel',
  'scarlet_witch',
  'chaos_orb',
  'thanos',
  'doom_orb',
];

function uploadGroupTextures(root: THREE.Object3D, renderer: THREE.WebGLRenderer): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!(m instanceof THREE.MeshStandardMaterial)) continue;
      if (m.map) renderer.initTexture(m.map);
      if (m.normalMap) renderer.initTexture(m.normalMap);
      if (m.roughnessMap) renderer.initTexture(m.roughnessMap);
      if (m.metalnessMap) renderer.initTexture(m.metalnessMap);
      if (m.aoMap) renderer.initTexture(m.aoMap);
      if (m.bumpMap) renderer.initTexture(m.bumpMap);
      if (m.emissiveMap) renderer.initTexture(m.emissiveMap);
    }
  });
}

function disposeWarmTempGroup(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) obj.skeleton.dispose();
    if (!(obj instanceof THREE.Mesh)) return;
    if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
    else obj.material.dispose();
  });
}

async function compilePrototypeVariant(
  id: ModelAssetId,
  proto: CachedModelProto,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  isDisposed: () => boolean,
  hologram = false
): Promise<void> {
  if (isDisposed()) return;
  const inst = instantiatePrototype(proto, {
    targetSize: 0.0001,
    articulate: true,
    ...(hologram ? { hologram: { color: 0x34d399, emissive: 0x059669, opacity: 0.6 } } : {}),
  });
  try {
    await renderer.compileAsync(inst.group, camera, scene);
  } catch {
    // Fallback harmless if context lost during teardown
  } finally {
    inst.clipController?.dispose();
    disposeWarmTempGroup(inst.group);
  }
  if (id === 'loki' && !hologram && !isDisposed()) {
    await compilePrototypeVariant(id, proto, renderer, scene, camera, isDisposed, true);
  }
}

export function preloadAndWarmAllMiniatures(
  renderer: THREE.WebGLRenderer | null,
  scene: THREE.Scene | null,
  camera: THREE.PerspectiveCamera | null,
  isDisposed: () => boolean,
  onModelWarmed?: (id: ModelAssetId) => void
): void {
  let idx = 0;
  const pump = () => {
    if (isDisposed() || idx >= ALL_PRELOAD_ORDER.length) return;
    const id = ALL_PRELOAD_ORDER[idx++];
    void loadModelProtoInternal(id).then(async (proto) => {
      if (!proto || isDisposed()) return;
      if (renderer && scene && camera) {
        uploadGroupTextures(proto.group, renderer);
        await compilePrototypeVariant(id, proto, renderer, scene, camera, isDisposed);
      }
      if (!isDisposed()) onModelWarmed?.(id);
    }).finally(() => {
      if (!isDisposed()) {
        window.setTimeout(pump, 160);
      }
    });
  };
  // Stagger background fetches & non-blocking shader warming after first paint
  window.setTimeout(() => {
    pump();
  }, 450);
}

export interface MiniatureCloneOptions {
  targetSize: number;
  articulate?: boolean;
  hologram?: {
    color: number;
    emissive: number;
    opacity: number;
  };
  emissiveTint?: {
    color: number;
    intensity: number;
  };
  /** Multiplicative tint applied to the base color map (e.g. 0x22c55e deepens greens) */
  colorTint?: number;
  /** Per-character accent emissive (used as additive glow on top of texture) */
  accentEmissive?: {
    color: number;
    intensity: number;
  };
  /** Subtle roughness/metalness tweak (lower = shinier, higher = rougher) */
  roughnessBias?: number;
  metalnessBump?: THREE.Texture | null;
  castShadow?: boolean;
  receiveShadow?: boolean;
  rotation?: [number, number, number];
  defaultClip?: string;
}

export interface ClonedMiniatureInstance {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  originalEmissives: THREE.Color[];
  bones: CharacterBones | null;
  clipController: GlbClipController | null;
}

function buildInstanceMaterial(
  srcMat: THREE.Material | THREE.Material[],
  opts: MiniatureCloneOptions
): THREE.MeshStandardMaterial {
  const baseMat = Array.isArray(srcMat) ? srcMat[0] : srcMat;
  if (opts.hologram) {
    return new THREE.MeshStandardMaterial({
      color: opts.hologram.color,
      emissive: opts.hologram.emissive,
      emissiveIntensity: 0.92,
      transparent: true,
      opacity: opts.hologram.opacity,
      roughness: 0.28,
      metalness: 0.35,
      envMapIntensity: 1.15,
    });
  }
  if (baseMat instanceof THREE.MeshStandardMaterial) {
    const mat = baseMat.clone();
    // Boost env reflections so PBR textures pop against the citadel scene
    mat.envMapIntensity = 1.45;
    mat.roughness = Math.max(mat.roughness, 0.22) + (opts.roughnessBias ?? 0);
    mat.metalness = Math.min(1, mat.metalness * 1.08);
    if (opts.metalnessBump && !mat.bumpMap && !mat.normalMap) {
      mat.bumpMap = opts.metalnessBump;
      mat.bumpScale = 0.022;
    }
    // Multiplicative base color tint deepens / saturates the character palette
    if (opts.colorTint !== undefined) {
      const tint = new THREE.Color(opts.colorTint);
      mat.color = mat.color.clone().multiply(tint);
    }
    if (opts.emissiveTint) {
      mat.emissive.setHex(opts.emissiveTint.color);
      mat.emissiveIntensity = Math.max(mat.emissiveIntensity, opts.emissiveTint.intensity);
    }
    if (opts.accentEmissive) {
      // Layered emissive glow: keep base emissive, add accent intensity on top
      const baseEmissive = mat.emissive.clone();
      const accentColor = new THREE.Color(opts.accentEmissive.color);
      // Blend accent into existing emissive so map-driven glow isn't wiped out
      mat.emissive = baseEmissive.lerp(accentColor, 0.55);
      mat.emissiveIntensity = Math.max(mat.emissiveIntensity, opts.accentEmissive.intensity);
    }
    return mat;
  }
  // Fallback: keep original material as MeshStandardMaterial-ish so we can still tint
  return new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.48,
    metalness: 0.25,
    envMapIntensity: 1.15,
  });
}

function collectInstanceMeshes(root: THREE.Object3D, opts: MiniatureCloneOptions) {
  const meshes: THREE.Mesh[] = [];
  const originalEmissives: THREE.Color[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = opts.castShadow ?? true;
    obj.receiveShadow = opts.receiveShadow ?? true;
    if (obj instanceof THREE.SkinnedMesh) obj.frustumCulled = false;
    const nextMat = buildInstanceMaterial(obj.material, opts);
    obj.material = nextMat;
    meshes.push(obj);
    originalEmissives.push(nextMat.emissive.clone());
  });
  return { meshes, originalEmissives };
}

function instantiatePrototype(
  proto: CachedModelProto,
  opts: MiniatureCloneOptions
): ClonedMiniatureInstance {
  if (proto.nativeRigged) {
    const cloned = SkeletonUtils.clone(proto.group) as THREE.Group;
    const outerWrapper = new THREE.Group();
    outerWrapper.scale.setScalar(opts.targetSize);
    if (opts.rotation) outerWrapper.rotation.set(opts.rotation[0], opts.rotation[1], opts.rotation[2]);
    outerWrapper.add(cloned);
    const { meshes, originalEmissives } = collectInstanceMeshes(cloned, opts);
    const clipController =
      proto.animations.length > 0
        ? new GlbClipController(cloned, proto.animations, opts.defaultClip ?? 'Idle')
        : null;
    return { group: outerWrapper, meshes, originalEmissives, bones: null, clipController };
  }

  const outerWrapper = opts.articulate ? new THREE.Group() : (proto.group.clone(true) as THREE.Group);
  if (opts.articulate) outerWrapper.scale.setScalar(opts.targetSize);
  else outerWrapper.scale.multiplyScalar(opts.targetSize);
  if (opts.rotation) outerWrapper.rotation.set(opts.rotation[0], opts.rotation[1], opts.rotation[2]);

  if (opts.articulate) {
    const meshes: THREE.Mesh[] = [];
    const originalEmissives: THREE.Color[] = [];
    const skelContainer = new THREE.Group();
    outerWrapper.add(skelContainer);
    const { bones, skeleton } = buildSkeletonHierarchy();
    skelContainer.add(bones.pelvis);
    skelContainer.updateMatrixWorld(true);
    skeleton.calculateInverses();
    proto.group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = buildInstanceMaterial(obj.material, opts);
      const skinned = new THREE.SkinnedMesh(obj.geometry, mat);
      skinned.castShadow = opts.castShadow ?? true;
      skinned.receiveShadow = opts.receiveShadow ?? true;
      skinned.frustumCulled = false;
      skelContainer.add(skinned);
      skinned.bind(skeleton);
      meshes.push(skinned);
      originalEmissives.push(mat.emissive.clone());
    });
    return { group: outerWrapper, meshes, originalEmissives, bones, clipController: null };
  }

  const { meshes, originalEmissives } = collectInstanceMeshes(outerWrapper, opts);
  return { group: outerWrapper, meshes, originalEmissives, bones: null, clipController: null };
}

export function createMiniatureInstanceSync(
  id: ModelAssetId,
  opts: MiniatureCloneOptions
): ClonedMiniatureInstance | null {
  const proto = resolvedPrototypeCache.get(id);
  return proto ? instantiatePrototype(proto, opts) : null;
}

export async function createMiniatureInstance(
  id: ModelAssetId,
  opts: MiniatureCloneOptions
): Promise<ClonedMiniatureInstance | null> {
  const proto = resolvedPrototypeCache.get(id) ?? (await loadModelProtoInternal(id));
  if (!proto) return null;
  return instantiatePrototype(proto, opts);
}
