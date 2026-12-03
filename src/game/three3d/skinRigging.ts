import * as THREE from 'three';

export type ModelAssetId =
  | 'hulk'
  | 'loki'
  | 'strange'
  | 'scarlet_witch'
  | 'doctor_doom'
  | 'loki_clone'
  | 'thor_odin'
  | 'tony_stark'
  | 'captain_marvel'
  | 'thanos'
  | 'sovereign_all'
  | 'stone'
  | 'chakra'
  | 'chaos_orb'
  | 'doom_orb';

// Maps original character model IDs to actual GLTF file names on disk
// (GLTF files retain Marvel character filenames; code uses original names)
const MODEL_FILE_MAP: Record<ModelAssetId, string> = {
  hulk: 'hulk',
  loki: 'loki',
  loki_clone: 'loki',
  strange: 'strange',
  scarlet_witch: 'scarlet_witch',
  doctor_doom: 'doctor_doom',
  thor_odin: 'power_thor',
  tony_stark: 'power_ironman',
  captain_marvel: 'power_marvel',
  thanos: 'power_thanos',
  sovereign_all: 'power_thanos',
  stone: 'proj_stone',
  chakra: 'proj_chakra',
  chaos_orb: 'proj_chaos_orb',
  doom_orb: 'proj_doom_orb',
};

export interface CharacterBones {
  pelvis: THREE.Bone;
  chest: THREE.Bone;
  head: THREE.Bone;
  leftArm: THREE.Bone;
  rightArm: THREE.Bone;
  leftLeg: THREE.Bone;
  rightLeg: THREE.Bone;
}

export interface AssetMeta {
  anchor: 'bottom' | 'center';
}

export const ASSET_META: Record<ModelAssetId, AssetMeta> = {
  hulk: { anchor: 'bottom' },
  loki: { anchor: 'bottom' },
  loki_clone: { anchor: 'bottom' },
  strange: { anchor: 'bottom' },
  scarlet_witch: { anchor: 'bottom' },
  doctor_doom: { anchor: 'bottom' },
  thor_odin: { anchor: 'center' },
  tony_stark: { anchor: 'center' },
  captain_marvel: { anchor: 'center' },
  thanos: { anchor: 'center' },
  sovereign_all: { anchor: 'center' },
  stone: { anchor: 'center' },
  chakra: { anchor: 'center' },
  chaos_orb: { anchor: 'center' },
  doom_orb: { anchor: 'center' },
};

export function getModelFileName(id: ModelAssetId): string {
  return MODEL_FILE_MAP[id];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes smooth 7-bone GPU skinning weights in normalized character coordinates
 * (y in [0..1], centered X/Z) so solid sculpted miniatures bend limbs, head, torso, and legs cleanly.
 * Bone layout:
 *  0: pelvis, 1: chest, 2: head, 3: leftArm, 4: rightArm, 5: leftLeg, 6: rightLeg
 */
export function attachHumanoidSkinWeights(
  geo: THREE.BufferGeometry,
  isArmoredWide = false,
  isCloaked = false
): void {
  const pos = geo.getAttribute('position');
  if (!pos) return;
  const count = pos.count;

  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  const armThreshInner = isArmoredWide ? 0.125 : 0.105;
  const armThreshOuter = isArmoredWide ? 0.25 : 0.22;

  const wArr = new Float32Array(7);

  for (let i = 0; i < count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    // Anchor bottom diorama rock plinth firmly to pelvis so base stays planted
    const baseLock = 1 - smoothstep(0.04, 0.11, vy);

    // Prevent wide cloaks/capes from bending asymmetrically when arms raise
    const capeGuard = isCloaked
      ? vy > 0.52
        ? smoothstep(-0.08, 0.03, vz)
        : smoothstep(-0.02, 0.08, vz)
      : vy > 0.58
        ? 1
        : smoothstep(-0.15, -0.02, vz);

    const armVert =
      smoothstep(isCloaked ? 0.40 : 0.31, isCloaked ? 0.50 : 0.45, vy) *
      (1 - smoothstep(0.92, 0.99, vy) * 0.2) *
      capeGuard *
      (1 - baseLock);

    const wLA = armVert * smoothstep(-armThreshInner, -armThreshOuter, vx);
    const wRA = armVert * smoothstep(armThreshInner, armThreshOuter, vx);

    const wHead =
      smoothstep(0.68, 0.78, vy) *
      (1 - smoothstep(0.13, 0.23, Math.abs(vx))) *
      (1 - Math.max(wLA, wRA));

    const legBand = isCloaked
      ? smoothstep(0.08, 0.15, vy) * (1 - smoothstep(0.26, 0.36, vy)) * smoothstep(-0.02, 0.08, vz) * (1 - baseLock) * 0.58
      : smoothstep(0.06, 0.13, vy) * (1 - smoothstep(0.32, 0.44, vy)) * (1 - baseLock);
    const wLL = legBand * smoothstep(-0.02, -0.10, vx);
    const wRL = legBand * smoothstep(0.02, 0.10, vx);

    let extSum = wHead + wLA + wRA + wLL + wRL;
    const scaleExt = extSum > 1 ? 1 / extSum : 1;

    wArr[2] = wHead * scaleExt;
    wArr[3] = wLA * scaleExt;
    wArr[4] = wRA * scaleExt;
    wArr[5] = wLL * scaleExt;
    wArr[6] = wRL * scaleExt;
    extSum = wArr[2] + wArr[3] + wArr[4] + wArr[5] + wArr[6];

    const rem = Math.max(0, 1 - extSum);
    const chestFrac = smoothstep(0.32, 0.50, vy) * (1 - baseLock);
    wArr[0] = rem * (1 - chestFrac);
    wArr[1] = rem * chestFrac;

    // Select top 4 bone weights and normalize
    const topIdx = [0, 1, 2, 3];
    for (let k = 0; k < 4; k++) {
      let bestB = 0;
      let bestW = -1;
      for (let b = 0; b < 7; b++) {
        let already = false;
        for (let p = 0; p < k; p++) {
          if (topIdx[p] === b) {
            already = true;
            break;
          }
        }
        if (!already && wArr[b] > bestW) {
          bestW = wArr[b];
          bestB = b;
        }
      }
      topIdx[k] = bestB;
      skinIndices[i * 4 + k] = bestB;
      skinWeights[i * 4 + k] = Math.max(0, bestW);
    }

    const sum4 =
      skinWeights[i * 4] +
      skinWeights[i * 4 + 1] +
      skinWeights[i * 4 + 2] +
      skinWeights[i * 4 + 3];
    if (sum4 > 1e-5) {
      for (let k = 0; k < 4; k++) skinWeights[i * 4 + k] /= sum4;
    } else {
      skinIndices[i * 4] = 0;
      skinWeights[i * 4] = 1;
    }
  }

  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
}

export function buildSkeletonHierarchy(): {
  bones: CharacterBones;
  skeleton: THREE.Skeleton;
} {
  const pelvis = new THREE.Bone();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.34, 0);

  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.set(0, 0.22, 0);
  pelvis.add(chest);

  const head = new THREE.Bone();
  head.name = 'head';
  head.position.set(0, 0.24, 0);
  chest.add(head);

  const leftArm = new THREE.Bone();
  leftArm.name = 'leftArm';
  leftArm.position.set(-0.20, 0.14, 0);
  chest.add(leftArm);

  const rightArm = new THREE.Bone();
  rightArm.name = 'rightArm';
  rightArm.position.set(0.20, 0.14, 0);
  chest.add(rightArm);

  const leftLeg = new THREE.Bone();
  leftLeg.name = 'leftLeg';
  leftLeg.position.set(-0.12, -0.04, 0);
  pelvis.add(leftLeg);

  const rightLeg = new THREE.Bone();
  rightLeg.name = 'rightLeg';
  rightLeg.position.set(0.12, -0.04, 0);
  pelvis.add(rightLeg);

  const bones: CharacterBones = {
    pelvis,
    chest,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
  };
  const skeleton = new THREE.Skeleton([pelvis, chest, head, leftArm, rightArm, leftLeg, rightLeg]);
  return { bones, skeleton };
}

export function markSharedResources(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) {
      obj.geometry.userData.sharedAsset = true;
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      const std = mat as THREE.MeshStandardMaterial;
      if (std.map) std.map.userData.sharedAsset = true;
      if (std.normalMap) std.normalMap.userData.sharedAsset = true;
      if (std.roughnessMap) std.roughnessMap.userData.sharedAsset = true;
      if (std.metalnessMap) std.metalnessMap.userData.sharedAsset = true;
      if (std.aoMap) std.aoMap.userData.sharedAsset = true;
      if (std.bumpMap) std.bumpMap.userData.sharedAsset = true;
      if (std.emissiveMap) std.emissiveMap.userData.sharedAsset = true;
    }
  });
}
