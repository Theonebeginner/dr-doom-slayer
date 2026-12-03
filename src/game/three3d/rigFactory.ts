import * as THREE from 'three';
import type { GlbClipController } from './clipController';
import {
  createMiniatureInstance,
  createMiniatureInstanceSync,
  type CharacterBones,
  type ModelAssetId,
} from './gltfAssets';

export interface ArticulatedBossRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  auraRing: THREE.Mesh | null;
  specialFxGroup: THREE.Group | null;
  fxShockwaves: THREE.Mesh[];
  fxLokiSeals: THREE.Mesh[];
  fxScepterOrbs: THREE.Mesh[];
  fxCloneRings: THREE.Mesh[];
  fxMandalas: THREE.Group[];
  fxSigilGlows: THREE.Mesh[];
  fxChaosRibbons: THREE.Mesh[];
  fxDoomHalos: THREE.Mesh[];
  fxDoomOrbits: THREE.Mesh[];
  hitFlashMeshes: THREE.Mesh[];
  originalEmissives: THREE.Color[];
  bones: CharacterBones | null;
  clipController: GlbClipController | null;
  baseHeight: number;
  disposed: boolean;
}

export const SHARED_SHADOW_GEO = new THREE.PlaneGeometry(3.2, 3.2);
SHARED_SHADOW_GEO.userData.sharedAsset = true;

export const SHARED_RING_GEO = new THREE.RingGeometry(0.95, 1.55, 48);
SHARED_RING_GEO.userData.sharedAsset = true;

export const SHARED_TORUS_THIN_GEO = new THREE.TorusGeometry(1.42, 0.04, 10, 48);
SHARED_TORUS_THIN_GEO.userData.sharedAsset = true;

export const SHARED_TORUS_MED_GEO = new THREE.TorusGeometry(1.62, 0.055, 10, 48);
SHARED_TORUS_MED_GEO.userData.sharedAsset = true;

export const SHARED_SPHERE_SMALL_GEO = new THREE.SphereGeometry(0.12, 12, 12);
SHARED_SPHERE_SMALL_GEO.userData.sharedAsset = true;

export function addContactShadow(root: THREE.Group, shadowTex: THREE.Texture, scale = 1): void {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(SHARED_SHADOW_GEO, mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  shadow.scale.setScalar(scale);
  root.add(shadow);
}

export function addPlaceholderHoloPillar(_bodyGroup: THREE.Group, _height: number, _colorHex: number): void {
  // Ground portal ring indicates position cleanly while the GLB streams in without wireframe clutter.
}

export function clearPlaceholders(parent: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  parent.traverse((obj) => {
    if (obj.userData.isLoadingPlaceholder) {
      toRemove.push(obj);
    }
  });
  for (const obj of toRemove) {
    obj.parent?.remove(obj);
    if (obj instanceof THREE.Mesh) {
      if (!obj.geometry.userData.sharedAsset) obj.geometry.dispose();
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
      else obj.material.dispose();
    }
  }
}

export function disposeTempInstance(group: THREE.Group): void {
  group.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh && obj.skeleton) {
      obj.skeleton.dispose();
    }
    if (!(obj instanceof THREE.Mesh)) return;
    if (!obj.geometry.userData.sharedAsset) obj.geometry.dispose();
    if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
    else obj.material.dispose();
  });
}

export function createArcaneMandalaGroup(colorHex: number, runeTex?: THREE.Texture): THREE.Group {
  const g = new THREE.Group();
  g.userData.isMandala = true;

  if (runeTex) {
    const runeDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 1.42),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        map: runeTex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    g.add(runeDisc);
  }

  const outer = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.66, 36),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  g.add(outer);

  const mid = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.43, 8),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  g.add(mid);

  const sq = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.48, 4),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  sq.rotation.z = Math.PI / 4;
  g.add(sq);

  return g;
}

export interface BossBuildConfig {
  assetId: ModelAssetId;
  baseHeight: number;
  shadowScale: number;
  placeholderColor: number;
  auraColor: number;
  auraOpacity: number;
  auraScale: number;
  metalBump?: THREE.Texture;
  hologram?: { color: number; emissive: number; opacity: number };
  emissiveTint?: { color: number; intensity: number };
  /** Multiplicative base color tint (deepens/saturates character palette) */
  colorTint?: number;
  /** Layered accent emissive glow on top of baked textures */
  accentEmissive?: { color: number; intensity: number };
  /** Roughness bias (lower = shinier) */
  roughnessBias?: number;
  rotationY?: number;
  attachSpecialFx?: (specialFx: THREE.Group, bodyGroup: THREE.Group) => void;
}

export function buildMiniatureBossRig(cfg: BossBuildConfig, contactShadow: THREE.Texture): ArticulatedBossRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const headGroup = new THREE.Group();
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const specialFxGroup = new THREE.Group();

  root.add(bodyGroup);
  bodyGroup.add(headGroup);
  bodyGroup.add(leftArm);
  bodyGroup.add(rightArm);
  bodyGroup.add(specialFxGroup);

  addContactShadow(root, contactShadow, cfg.shadowScale);
  addPlaceholderHoloPillar(bodyGroup, cfg.baseHeight, cfg.placeholderColor);

  const auraMat = new THREE.MeshBasicMaterial({
    color: cfg.auraColor,
    transparent: true,
    opacity: cfg.auraOpacity,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraRing = new THREE.Mesh(SHARED_RING_GEO, auraMat);
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.05;
  auraRing.scale.setScalar(cfg.auraScale);
  root.add(auraRing);

  cfg.attachSpecialFx?.(specialFxGroup, bodyGroup);

  const fxShockwaves: THREE.Mesh[] = [];
  const fxLokiSeals: THREE.Mesh[] = [];
  const fxScepterOrbs: THREE.Mesh[] = [];
  const fxCloneRings: THREE.Mesh[] = [];
  const fxMandalas: THREE.Group[] = [];
  const fxSigilGlows: THREE.Mesh[] = [];
  const fxChaosRibbons: THREE.Mesh[] = [];
  const fxDoomHalos: THREE.Mesh[] = [];
  const fxDoomOrbits: THREE.Mesh[] = [];
  specialFxGroup.traverse((o) => {
    if (o.userData.isShockwave) fxShockwaves.push(o as THREE.Mesh);
    else if (o.userData.isLokiSeal) fxLokiSeals.push(o as THREE.Mesh);
    else if (o.userData.isScepterOrb) fxScepterOrbs.push(o as THREE.Mesh);
    else if (o.userData.isCloneRing) fxCloneRings.push(o as THREE.Mesh);
    else if (o.userData.isMandala) fxMandalas.push(o as THREE.Group);
    else if (o.userData.isSigilGlow) fxSigilGlows.push(o as THREE.Mesh);
    else if (o.userData.isChaosRibbon) fxChaosRibbons.push(o as THREE.Mesh);
    else if (o.userData.isDoomHalo) fxDoomHalos.push(o as THREE.Mesh);
    else if (o.userData.isDoomOrbit) fxDoomOrbits.push(o as THREE.Mesh);
  });

  const rig: ArticulatedBossRig = {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    auraRing,
    specialFxGroup,
    fxShockwaves,
    fxLokiSeals,
    fxScepterOrbs,
    fxCloneRings,
    fxMandalas,
    fxSigilGlows,
    fxChaosRibbons,
    fxDoomHalos,
    fxDoomOrbits,
    hitFlashMeshes: [],
    originalEmissives: [],
    bones: null,
    clipController: null,
    baseHeight: cfg.baseHeight,
    disposed: false,
  };

  const instOpts = {
    targetSize: cfg.baseHeight,
    articulate: true,
    metalnessBump: cfg.metalBump ?? null,
    hologram: cfg.hologram,
    emissiveTint: cfg.emissiveTint,
    colorTint: cfg.colorTint,
    accentEmissive: cfg.accentEmissive,
    roughnessBias: cfg.roughnessBias,
    rotation: cfg.rotationY ? ([0, cfg.rotationY, 0] as [number, number, number]) : undefined,
    defaultClip: 'Idle',
  };

  const attachInstance = (inst: NonNullable<Awaited<ReturnType<typeof createMiniatureInstance>>>) => {
    if (rig.disposed) {
      inst.clipController?.dispose();
      disposeTempInstance(inst.group);
      return;
    }
    clearPlaceholders(bodyGroup);
    bodyGroup.add(inst.group);
    rig.hitFlashMeshes = inst.meshes;
    rig.originalEmissives = inst.originalEmissives;
    rig.bones = inst.bones;
    rig.clipController = inst.clipController;
  };

  const syncInst = createMiniatureInstanceSync(cfg.assetId, instOpts);
  if (syncInst) {
    attachInstance(syncInst);
  } else {
    void createMiniatureInstance(cfg.assetId, instOpts).then((inst) => {
      if (inst) attachInstance(inst);
    });
  }

  return rig;
}
