import * as THREE from 'three';
import type { PlayerPowerId } from '../types';
import type { GlbClipController } from './clipController';
import {
  createMiniatureInstance,
  createMiniatureInstanceSync,
  type ModelAssetId,
} from './gltfAssets';
import { disposeTempInstance } from './rigFactory';

export interface HeroGauntletRig {
  root: THREE.Group;
  currentPowerId: PlayerPowerId | null;
  emitterCore: THREE.Mesh | null;
  muzzleFlash: THREE.Mesh;
  muzzleLight: THREE.PointLight;
  stoneMeshes: THREE.Mesh[];
  lightningArcs: THREE.Group | null;
  clipController: GlbClipController | null;
  lastRecoil: number;
  prewarmPower: (powerId: PlayerPowerId, metalBump: THREE.Texture) => void;
  rebuildForPower: (powerId: PlayerPowerId, metalBump: THREE.Texture, primaryHex: string) => void;
  disposeAll: () => void;
}

const POWER_ASSET_CONFIG: Record<
  PlayerPowerId,
  {
    assetId: ModelAssetId;
    size: number;
    pos: [number, number, number];
    rot: [number, number, number];
    muzzleOffset: [number, number, number];
    emissiveHex: number;
  }
> = {
  thor_odin: {
    assetId: 'thor_odin',
    size: 0.72,
    pos: [0.02, -0.04, 0.0],
    rot: [-0.46, -1.18, 0.24],
    muzzleOffset: [-0.08, 0.16, -0.26],
    emissiveHex: 0x38bdf8,
  },
  tony_stark: {
    assetId: 'tony_stark',
    size: 0.64,
    pos: [0.02, -0.05, 0.02],
    rot: [-0.38, -0.46, 0.14],
    muzzleOffset: [-0.04, 0.08, -0.28],
    emissiveHex: 0x67e8f9,
  },
  captain_marvel: {
    assetId: 'captain_marvel',
    size: 0.64,
    pos: [0.04, -0.05, 0.02],
    rot: [-0.36, -0.32, 0.12],
    muzzleOffset: [-0.04, 0.10, -0.26],
    emissiveHex: 0xfbbf24,
  },
  thanos: {
    assetId: 'thanos',
    size: 0.64,
    pos: [0.04, -0.06, 0.02],
    rot: [-0.38, -0.30, 0.12],
    muzzleOffset: [-0.03, 0.12, -0.26],
    emissiveHex: 0xa855f7,
  },
  sovereign_all: {
    assetId: 'sovereign_all',
    size: 0.66,
    pos: [0.04, -0.06, 0.02],
    rot: [-0.38, -0.30, 0.12],
    muzzleOffset: [-0.03, 0.12, -0.26],
    emissiveHex: 0x38bdf8,
  },
};

export function createHeroGauntletRig(flareTex?: THREE.Texture): HeroGauntletRig {
  const root = new THREE.Group();
  const modelHolder = new THREE.Group();
  root.add(modelHolder);

  const muzzleGeo = new THREE.PlaneGeometry(0.68, 0.68);
  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    map: flareTex ?? null,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const muzzleFlash = new THREE.Mesh(muzzleGeo, muzzleMat);
  muzzleFlash.position.set(0, 0.12, -0.36);
  root.add(muzzleFlash);

  const muzzleLight = new THREE.PointLight(0x38bdf8, 0, 8, 2);
  muzzleLight.position.set(0, 0.25, -0.42);
  root.add(muzzleLight);

  interface CachedWeaponSlot {
    holder: THREE.Group;
    emitterCore: THREE.Mesh;
    lightningArcs: THREE.Group | null;
    clipController: GlbClipController | null;
    ready: boolean;
  }
  const weaponCache = new Map<PlayerPowerId, CachedWeaponSlot>();

  const ensureWeaponSlot = (powerId: PlayerPowerId, metalBump: THREE.Texture, makeActive: boolean): CachedWeaponSlot => {
    const existing = weaponCache.get(powerId);
    if (existing) {
      if (makeActive) {
        existing.holder.visible = true;
        existing.clipController?.resetForPoolReuse('Idle');
        rig.emitterCore = existing.emitterCore;
        rig.lightningArcs = existing.lightningArcs;
        rig.clipController = existing.clipController;
      }
      return existing;
    }

    const cfg = POWER_ASSET_CONFIG[powerId];
    const slotHolder = new THREE.Group();
    slotHolder.visible = makeActive;
    modelHolder.add(slotHolder);

    const emitterCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 12, 12),
      new THREE.MeshBasicMaterial({
        color: cfg.emissiveHex,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    emitterCore.position.set(cfg.muzzleOffset[0], cfg.muzzleOffset[1], cfg.muzzleOffset[2] + 0.10);
    slotHolder.add(emitterCore);

    let lightningArcs: THREE.Group | null = null;
    if (powerId === 'thor_odin' || powerId === 'captain_marvel' || powerId === 'sovereign_all') {
      const arcs = new THREE.Group();
      const arcColor =
        powerId === 'captain_marvel' ? 0xfbbf24 : powerId === 'sovereign_all' ? 0x67e8f9 : 0x38bdf8;
      for (let i = 0; i < 2; i++) {
        const arcRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.13 + i * 0.025, 0.0032, 6, 28, Math.PI * 1.15),
          new THREE.MeshBasicMaterial({
            color: i === 1 && powerId === 'captain_marvel' ? 0xef4444 : arcColor,
            transparent: true,
            opacity: 0.34,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        arcRing.rotation.set(i * 0.9, i * 1.2, 0.5);
        arcs.add(arcRing);
      }
      arcs.position.set(cfg.muzzleOffset[0] + 0.01, cfg.muzzleOffset[1] - 0.01, cfg.muzzleOffset[2] + 0.12);
      slotHolder.add(arcs);
      lightningArcs = arcs;
    }

    const slotEntry: CachedWeaponSlot = {
      holder: slotHolder,
      emitterCore,
      lightningArcs,
      clipController: null,
      ready: false,
    };
    weaponCache.set(powerId, slotEntry);
    if (makeActive) {
      rig.emitterCore = emitterCore;
      rig.lightningArcs = lightningArcs;
      rig.clipController = null;
    }

    const instOpts = {
      targetSize: cfg.size,
      metalnessBump: metalBump,
      castShadow: false,
      receiveShadow: false,
      rotation: cfg.rot,
      defaultClip: 'Idle',
    };

    const attachWeaponInstance = (inst: NonNullable<Awaited<ReturnType<typeof createMiniatureInstance>>>) => {
      inst.group.traverse((child) => {
        const n = child.name;
        if (
          n.startsWith('Icosphere') ||
          n === 'Mind' ||
          n === 'Power' ||
          n === 'Reality' ||
          n === 'Soul' ||
          n === 'Space' ||
          n === 'Time'
        ) {
          child.visible = false;
        }
      });
      inst.group.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      slotHolder.add(inst.group);
      slotEntry.clipController = inst.clipController;
      slotEntry.ready = true;
      if (rig.currentPowerId === powerId) {
        rig.clipController = inst.clipController;
      }
    };

    const syncInst = createMiniatureInstanceSync(cfg.assetId, instOpts);
    if (syncInst) {
      attachWeaponInstance(syncInst);
    } else {
      void createMiniatureInstance(cfg.assetId, instOpts).then((inst) => {
        if (inst) attachWeaponInstance(inst);
      });
    }
    return slotEntry;
  };

  const rig: HeroGauntletRig = {
    root,
    currentPowerId: null,
    emitterCore: null,
    muzzleFlash,
    muzzleLight,
    stoneMeshes: [],
    lightningArcs: null,
    clipController: null,
    lastRecoil: 0,
    prewarmPower(powerId, metalBump) {
      ensureWeaponSlot(powerId, metalBump, rig.currentPowerId === powerId);
    },
    rebuildForPower(powerId, metalBump, primaryHex) {
      if (rig.currentPowerId === powerId) return;
      rig.currentPowerId = powerId;

      const cfg = POWER_ASSET_CONFIG[powerId];
      muzzleFlash.position.set(cfg.muzzleOffset[0], cfg.muzzleOffset[1], cfg.muzzleOffset[2]);
      muzzleLight.position.set(cfg.muzzleOffset[0], cfg.muzzleOffset[1] + 0.08, cfg.muzzleOffset[2] - 0.06);
      muzzleLight.color.set(primaryHex);
      muzzleMat.color.set(primaryHex);

      for (const [id, entry] of weaponCache.entries()) {
        entry.holder.visible = id === powerId;
      }
      ensureWeaponSlot(powerId, metalBump, true);
    },
    disposeAll() {
      for (const entry of weaponCache.values()) {
        entry.clipController?.dispose();
        disposeTempInstance(entry.holder);
      }
      weaponCache.clear();
      rig.clipController = null;
    },
  };

  return rig;
}

const POWER_MOTION_PROFILE: Record<
  PlayerPowerId,
  { idleFreq: number; idleBob: number; idleSway: number; fireDx: number; fireDy: number; fireDz: number; pitchStrike: number; yawStrike: number; rollStrike: number }
> = {
  thor_odin: { idleFreq: 2.9, idleBob: 0.018, idleSway: 0.022, fireDx: -0.44, fireDy: 0.24, fireDz: -0.38, pitchStrike: -0.82, yawStrike: 0.58, rollStrike: 1.18 },
  tony_stark: { idleFreq: 5.2, idleBob: 0.008, idleSway: 0.006, fireDx: -0.06, fireDy: 0.04, fireDz: 0.14, pitchStrike: 0.22, yawStrike: 0.06, rollStrike: 0.12 },
  captain_marvel: { idleFreq: 4.4, idleBob: 0.022, idleSway: 0.026, fireDx: -0.16, fireDy: 0.14, fireDz: -0.34, pitchStrike: -0.26, yawStrike: 0.22, rollStrike: 0.56 },
  thanos: { idleFreq: 2.4, idleBob: 0.016, idleSway: 0.012, fireDx: -0.20, fireDy: 0.22, fireDz: -0.42, pitchStrike: -0.34, yawStrike: 0.28, rollStrike: 0.36 },
  sovereign_all: { idleFreq: 3.6, idleBob: 0.024, idleSway: 0.028, fireDx: -0.24, fireDy: 0.18, fireDz: -0.38, pitchStrike: -0.30, yawStrike: 0.32, rollStrike: 0.64 },
};

export function updateFirstPersonGauntlet(
  gauntletRig: HeroGauntletRig,
  metalBump: THREE.Texture,
  powerId: PlayerPowerId,
  activePrimary: string,
  aimX: number,
  aimY: number,
  recoil: number,
  timeSec: number,
  dt: number
): void {
  gauntletRig.rebuildForPower(powerId, metalBump, activePrimary);
  if (gauntletRig.clipController) {
    if (recoil > gauntletRig.lastRecoil + 0.3 || (recoil > 0.72 && gauntletRig.lastRecoil <= 0.72)) {
      gauntletRig.clipController.triggerOneShot('Fire', 0.05, 1.35);
    } else {
      gauntletRig.clipController.setLoop('Idle', 1.0, 0.14);
    }
    gauntletRig.clipController.update(dt);
  }
  gauntletRig.lastRecoil = recoil;
  const strike = recoil > 0 ? Math.sin(Math.min(1, recoil) * Math.PI) : 0;
  const mp = POWER_MOTION_PROFILE[powerId];
  const idleY = Math.sin(timeSec * mp.idleFreq) * mp.idleBob;
  const idleX = Math.cos(timeSec * mp.idleFreq * 0.7) * mp.idleSway;
  gauntletRig.root.position.set(
    0.44 + (aimX - 0.5) * 0.28 + idleX + strike * mp.fireDx,
    -0.27 + (0.5 - aimY) * 0.16 + strike * mp.fireDy - recoil * 0.04 + idleY,
    -1.05 + strike * mp.fireDz + recoil * 0.12
  );

  gauntletRig.root.rotation.set(
    recoil * (powerId === 'thor_odin' ? 0.12 : 0.40) + strike * mp.pitchStrike + (0.5 - aimY) * 0.28,
    (0.5 - aimX) * 0.45 - 0.14 + strike * mp.yawStrike,
    -0.08 + Math.sin(timeSec * mp.idleFreq * 0.8) * 0.05 + strike * mp.rollStrike
  );

  const flashAlpha = recoil > 0.08 ? Math.min(1, (recoil - 0.08) * 1.45) : 0;
  (gauntletRig.muzzleFlash.material as THREE.MeshBasicMaterial).opacity = flashAlpha * 0.96;
  gauntletRig.muzzleFlash.scale.setScalar(1.0 + Math.pow(flashAlpha, 0.7) * 2.8);
  gauntletRig.muzzleFlash.rotation.z = timeSec * 6.5;
  gauntletRig.muzzleLight.intensity = flashAlpha * 4.2;

  if (gauntletRig.emitterCore) {
    gauntletRig.emitterCore.scale.setScalar(0.9 + Math.sin(timeSec * 3.6) * 0.12 + flashAlpha * 0.75);
  }
  if (gauntletRig.lightningArcs) {
    gauntletRig.lightningArcs.rotation.y = timeSec * (1.8 + flashAlpha * 2.8);
    gauntletRig.lightningArcs.rotation.z = Math.sin(timeSec * 1.6) * 0.35;
  }
  for (let i = 0; i < gauntletRig.stoneMeshes.length; i++) {
    const angle = (i / 6) * Math.PI * 2 + timeSec * (1.8 + flashAlpha * 3.0);
    const stone = gauntletRig.stoneMeshes[i];
    stone.position.set(
      0.02 + Math.cos(angle) * 0.24,
      0.06 + Math.sin(angle * 2) * 0.06,
      0.04 + Math.sin(angle) * 0.22
    );
    stone.rotation.y = timeSec * 3.2 + i;
  }
}
