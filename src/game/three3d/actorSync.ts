import * as THREE from 'three';
import type { EnemyEntity, EnemyType } from '../types';
import { syncBossClipState, type ClipSyncState, type GlbClipController } from './clipController';
import { updateBossSpecialFx } from './bossSpecialFx';
import {
  animateBossSkeleton,
  buildDoctorDoom3D,
  buildStrange3D,
  buildHulk3D,
  buildLoki3D,
  buildProjectile3D,
  buildScarletWitch3D,
  type ArticulatedBossRig,
} from './models';
import { _flashColor, _v3B, disposeObject3D, normToWorldAtZ } from './mathScratch';
import type { CitadelTextureSet } from './textures';

export interface LiveActorEntry {
  type: EnemyType;
  rig: ArticulatedBossRig | null;
  projGroup: THREE.Group | null;
  lastX: number;
  velBank: number;
  hadHitFlash: boolean;
  clipSync: ClipSyncState;
}

const MAX_PROJ_POOL_PER_TYPE = 4;
const projectilePool = new Map<EnemyType, THREE.Group[]>();
const bossRigPool = new Map<EnemyType, ArticulatedBossRig[]>();

function acquireProjectileGroup(
  type: EnemyType,
  textures: CitadelTextureSet
): THREE.Group {
  const bucket = projectilePool.get(type);
  const reused = bucket?.pop();
  if (reused) {
    reused.visible = true;
    return reused;
  }
  return buildProjectile3D(type, textures.stoneColor, textures.stoneBump);
}

function releaseProjectileGroup(
  scene: THREE.Scene,
  type: EnemyType,
  group: THREE.Group
): void {
  const bucket = projectilePool.get(type) ?? [];
  if (bucket.length < MAX_PROJ_POOL_PER_TYPE) {
    group.visible = false;
    bucket.push(group);
    projectilePool.set(type, bucket);
    return;
  }
  (group.userData.clipController as GlbClipController | undefined)?.dispose();
  disposeObject3D(scene, group);
}

function acquireBossRig(
  type: EnemyType,
  textures: CitadelTextureSet
): ArticulatedBossRig | null {
  const bucket = bossRigPool.get(type);
  const reused = bucket?.pop();
  if (reused) {
    reused.disposed = false;
    reused.root.visible = true;
    reused.root.scale.setScalar(1);
    reused.root.rotation.set(0, 0, 0);
    reused.bodyGroup.rotation.set(0, 0, 0);
    reused.bodyGroup.position.set(0, 0, 0);
    reused.clipController?.resetForPoolReuse('Idle');
    for (let i = 0; i < reused.hitFlashMeshes.length; i++) {
      const mat = reused.hitFlashMeshes[i].material as THREE.MeshStandardMaterial;
      mat.emissive.copy(reused.originalEmissives[i]);
      if (mat.userData.origEmissiveIntensity !== undefined) {
        mat.emissiveIntensity = mat.userData.origEmissiveIntensity as number;
      }
    }
    return reused;
  }
  if (type === 'hulk') return buildHulk3D(textures.metalBump, textures.contactShadow, textures.vfx);
  if (type === 'loki' || type === 'loki_clone') return buildLoki3D(type === 'loki_clone', textures.metalBump, textures.contactShadow, textures.vfx);
  if (type === 'strange') return buildStrange3D(textures.metalBump, textures.contactShadow, textures.vfx);
  if (type === 'scarlet_witch') return buildScarletWitch3D(textures.metalBump, textures.contactShadow, textures.vfx);
  if (type === 'doctor_doom') return buildDoctorDoom3D(textures.metalBump, textures.contactShadow, textures.vfx);
  return null;
}

function releaseBossRig(
  scene: THREE.Scene,
  type: EnemyType,
  rig: ArticulatedBossRig
): void {
  const cap = type === 'loki_clone' ? 2 : 1;
  const bucket = bossRigPool.get(type) ?? [];
  if (bucket.length < cap) {
    rig.root.visible = false;
    scene.remove(rig.root);
    bucket.push(rig);
    bossRigPool.set(type, bucket);
    return;
  }
  rig.disposed = true;
  rig.clipController?.dispose();
  disposeObject3D(scene, rig.root);
}

export function prewarmBossRig(
  type: EnemyType,
  textures: CitadelTextureSet
): void {
  if (type === 'stone' || type === 'chakra' || type === 'chaos_orb' || type === 'doom_orb') {
    const bucket = projectilePool.get(type) ?? [];
    if (bucket.length < 1) {
      const g = buildProjectile3D(type, textures.stoneColor, textures.stoneBump);
      g.visible = false;
      bucket.push(g);
      projectilePool.set(type, bucket);
    }
    return;
  }
  const cap = type === 'loki_clone' ? 2 : 1;
  const bucket = bossRigPool.get(type) ?? [];
  while (bucket.length < cap) {
    const rig =
      type === 'hulk'
        ? buildHulk3D(textures.metalBump, textures.contactShadow, textures.vfx)
        : type === 'loki' || type === 'loki_clone'
          ? buildLoki3D(type === 'loki_clone', textures.metalBump, textures.contactShadow, textures.vfx)
          : type === 'strange'
            ? buildStrange3D(textures.metalBump, textures.contactShadow, textures.vfx)
            : type === 'scarlet_witch'
              ? buildScarletWitch3D(textures.metalBump, textures.contactShadow, textures.vfx)
              : type === 'doctor_doom'
                ? buildDoctorDoom3D(textures.metalBump, textures.contactShadow, textures.vfx)
                : null;
    if (!rig) break;
    rig.root.visible = false;
    bucket.push(rig);
  }
  bossRigPool.set(type, bucket);
}

export function clearActorPool(scene: THREE.Scene): void {
  for (const bucket of projectilePool.values()) {
    for (const g of bucket) {
      if (g.parent === scene || g.parent === null) {
        (g.userData.clipController as GlbClipController | undefined)?.dispose();
        disposeObject3D(scene, g);
      }
    }
  }
  projectilePool.clear();
  for (const bucket of bossRigPool.values()) {
    for (const rig of bucket) {
      rig.disposed = true;
      rig.clipController?.dispose();
      disposeObject3D(scene, rig.root);
    }
  }
  bossRigPool.clear();
}

function createActorEntry(
  scene: THREE.Scene,
  textures: CitadelTextureSet,
  e: EnemyEntity
): LiveActorEntry {
  const rig = acquireBossRig(e.type, textures);
  let projGroup: THREE.Group | null = null;
  if (rig) {
    scene.add(rig.root);
  } else {
    projGroup = acquireProjectileGroup(e.type, textures);
    if (projGroup.parent !== scene) scene.add(projGroup);
  }
  return {
    type: e.type,
    rig,
    projGroup,
    lastX: e.x,
    velBank: 0,
    hadHitFlash: false,
    clipSync: { prevState: e.state, prevHitFlash: e.hitFlash, prevAbilityTag: e.activeAbilityTag, seeded: false },
  };
}

export function hideCombatActors(actors: Map<number, LiveActorEntry>): void {
  for (const entry of actors.values()) {
    if (entry.rig) entry.rig.root.visible = false;
    if (entry.projGroup) entry.projGroup.visible = false;
  }
}

export function animateTitleDoomRig(titleDoomRig: ArticulatedBossRig, timeSec: number, dt: number): void {
  const sway = Math.cos(timeSec * 0.85) * 0.22;
  if (titleDoomRig.clipController) {
    const cycle = timeSec % 6.0;
    titleDoomRig.clipController.setLoop(cycle > 4.2 ? 'Attack' : 'Idle', cycle > 4.2 ? 1.05 : 0.9, 0.28);
    titleDoomRig.clipController.update(dt);
  } else {
    animateBossSkeleton(titleDoomRig, 'doctor_doom', timeSec, 0, 0, 0, sway);
  }
  titleDoomRig.bodyGroup.position.set(0, Math.sin(timeSec * 1.9) * 0.14, Math.sin(timeSec * 1.1) * 0.35);
  titleDoomRig.bodyGroup.rotation.set(Math.sin(timeSec * 1.3) * 0.05, 0, -sway * 0.18);
  titleDoomRig.root.position.x = -3.45 + Math.sin(timeSec * 0.85) * 0.42;
  titleDoomRig.root.rotation.y = 0.28 + Math.sin(timeSec * 0.65) * 0.24;
  for (let i = 0; i < titleDoomRig.fxDoomHalos.length; i++) {
    const o = titleDoomRig.fxDoomHalos[i];
    o.rotation.z = timeSec * 1.8;
    o.scale.setScalar(1.48 + Math.sin(timeSec * 3.1) * 0.08);
  }
  for (let i = 0; i < titleDoomRig.fxDoomOrbits.length; i++) {
    titleDoomRig.fxDoomOrbits[i].scale.setScalar(1.0 + Math.sin(timeSec * 7.5) * 0.28);
  }
}

export function syncCombatActors(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  textures: CitadelTextureSet,
  actors: Map<number, LiveActorEntry>,
  enemies: EnemyEntity[],
  timeSec: number,
  dt: number
): void {
  const aliveIds = new Set<number>();

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    aliveIds.add(e.id);

    let entry = actors.get(e.id);
    if (!entry || entry.type !== e.type) {
      if (entry) {
        if (entry.rig) releaseBossRig(scene, entry.type, entry.rig);
        if (entry.projGroup) releaseProjectileGroup(scene, entry.type, entry.projGroup);
      }
      entry = createActorEntry(scene, textures, e);
      actors.set(e.id, entry);
    }

    const isProjectile =
      e.type === 'stone' || e.type === 'chakra' || e.type === 'chaos_orb' || e.type === 'doom_orb';

    if (entry.rig) {
      const rig = entry.rig;
      rig.root.visible = true;
      if (entry.clipSync.prevState === 'ko' && e.state !== 'ko') {
        rig.clipController?.resetForPoolReuse('Idle');
        entry.clipSync.seeded = false;
        entry.clipSync.prevAbilityTag = e.activeAbilityTag;
      }
      const dxFrame = e.x - entry.lastX;
      entry.lastX = e.x;
      const targetBank = Math.max(-0.5, Math.min(0.5, (Math.abs(e.vx) > 0.02 ? e.vx * 1.6 : dxFrame * 45)));
      entry.velBank += (targetBank - entry.velBank) * 0.18;

      const baseZ = e.type === 'loki_clone' ? -7.2 : -6.2;
      const depthWeave = Math.cos(timeSec * 1.85 + e.phase) * 1.38;
      const lunge = e.state === 'telegraph' ? e.telegraphProgress : 0;
      const hitKick = e.hitFlash > 0 ? Math.min(1, e.hitFlash / 0.1) : 0;
      const worldZ = baseZ + depthWeave + lunge * 1.5 - hitKick * 0.85;
      normToWorldAtZ(camera, e.x, e.y, worldZ, _v3B);

      const isLevitating = e.type === 'strange' || e.type === 'scarlet_witch' || e.type === 'doctor_doom';
      const feetY = Math.max(0, _v3B.y - rig.baseHeight * 0.52);

      if (rig.clipController) {
        syncBossClipState(rig.clipController, entry.clipSync, e.state, e.hitFlash, e.activeAbilityTag, e.vx, e.vy, e.phase, dt);
      } else {
        animateBossSkeleton(rig, e.type, timeSec, e.phase, lunge, hitKick, entry.velBank);
      }

      let specialOffsetY = Math.sin(timeSec * 3.8 + e.phase) * (isLevitating ? 0.28 : 0.08);
      let specialOffsetX = 0;

      if (e.type === 'hulk' && lunge > 0.04) {
        specialOffsetY = Math.sin(Math.min(1, lunge * 1.05) * Math.PI) * 0.68;
      } else if (e.type === 'loki' || e.type === 'loki_clone') {
        specialOffsetX = Math.sin(timeSec * 4.8 + e.phase) * (e.type === 'loki_clone' ? 0.38 : 0.24);
        specialOffsetY = Math.abs(Math.sin(timeSec * 5.2 + e.phase)) * 0.14;
      } else if (isLevitating) {
        specialOffsetY += lunge * 0.42;
      }

      const groundedY = Math.max(0, Math.min(0.45, feetY * 0.25)) + specialOffsetY;
      rig.root.position.set(
        _v3B.x + specialOffsetX,
        isLevitating ? Math.max(0.22, Math.min(1.15, feetY * 0.35 + specialOffsetY * 0.55)) : groundedY,
        worldZ
      );

      const hasKoAnim = Boolean(rig.clipController?.has('KO'));
      const modelScale = e.isBoss ? 1.15 * Math.min(1.25, Math.max(0.85, e.scale)) : 0.96 * e.scale;
      const koDrop = e.state === 'ko' && !hasKoAnim ? Math.max(0.05, Math.min(1, e.koTimer / 0.55)) : 1;
      const koSpin = e.state === 'ko' && !hasKoAnim ? 1 - koDrop : 0;
      const breatheY = !rig.clipController && e.type === 'hulk' && lunge < 0.04 ? 1 + Math.sin(timeSec * 5.0 + e.phase) * 0.038 : 1;
      rig.root.scale.set(modelScale, modelScale * koDrop * breatheY, modelScale);

      const paceTurn = Math.sin(timeSec * 1.65 + e.phase) * 0.34 + entry.velBank * 0.65;
      rig.root.rotation.y = Math.atan2(-_v3B.x, 9.6 - worldZ) * 0.65 + paceTurn + koSpin * 1.8;
      rig.bodyGroup.rotation.x = -hitKick * 0.36 + lunge * (e.type === 'hulk' ? 0.38 : 0.24) - koSpin * 0.72;
      rig.bodyGroup.rotation.z =
        hitKick * (e.side === 'right' ? -0.22 : 0.22) -
        entry.velBank * (isLevitating ? 0.42 : 0.24) +
        (e.type === 'scarlet_witch' ? Math.sin(timeSec * 3.4 + e.phase) * 0.14 : 0) +
        (e.type === 'hulk' ? Math.sin(timeSec * 4.5 + e.phase) * 0.08 : 0) +
        koSpin * 0.35;
      rig.bodyGroup.position.z = lunge * (e.type === 'hulk' ? 2.4 : 1.55) - hitKick * 0.45 - koSpin * 1.4;

      updateBossSpecialFx(rig, e, timeSec, lunge);

      if (e.hitFlash > 0 || entry.hadHitFlash) {
        for (let mIdx = 0; mIdx < rig.hitFlashMeshes.length; mIdx++) {
          const mat = rig.hitFlashMeshes[mIdx].material as THREE.MeshStandardMaterial;
          if (mat.userData.origEmissiveIntensity === undefined) {
            mat.userData.origEmissiveIntensity = mat.emissiveIntensity;
          }
          if (e.hitFlash > 0) {
            mat.emissive.copy(_flashColor);
            mat.emissiveIntensity = 0.65 * hitKick;
          } else {
            mat.emissive.copy(rig.originalEmissives[mIdx]);
            mat.emissiveIntensity = mat.userData.origEmissiveIntensity as number;
          }
        }
        entry.hadHitFlash = e.hitFlash > 0;
      }
    } else if (entry.projGroup && isProjectile) {
      entry.projGroup.visible = true;
      const depthT = Math.max(0, Math.min(1, (e.scale - 0.45) / 1.55));
      const projZ = THREE.MathUtils.lerp(-7.5, 4.4, depthT);
      normToWorldAtZ(camera, e.x, e.y, projZ, _v3B);
      if (e.type === 'stone') _v3B.y += Math.sin(depthT * Math.PI) * 1.15;
      else if (e.type === 'chaos_orb') {
        _v3B.x += Math.sin(timeSec * 8.5 + e.phase) * 0.24;
        _v3B.y += Math.cos(timeSec * 7.2 + e.phase) * 0.18;
      }
      entry.projGroup.position.copy(_v3B);
      const pulse = e.type === 'chaos_orb' || e.type === 'doom_orb' ? 1 + Math.sin(timeSec * 14 + e.phase) * 0.14 : 1;
      entry.projGroup.scale.setScalar((0.55 + depthT * 0.62) * pulse);

      const projClip = entry.projGroup.userData.clipController as GlbClipController | undefined;
      projClip?.update(dt);
      if (e.type === 'stone') {
        entry.projGroup.rotation.set(timeSec * 4.2 + e.phase, timeSec * 2.9 + e.phase, timeSec * 1.8);
      } else if (e.type === 'chakra') {
        entry.projGroup.rotation.set(0.68 + Math.sin(timeSec * 5) * 0.22, Math.sin(timeSec * 3.5) * 0.25, timeSec * 12 + e.phase);
      } else if (e.type === 'chaos_orb') {
        entry.projGroup.rotation.set(timeSec * 2.2 + e.phase, timeSec * 5.8 + e.phase, timeSec * 4.6);
      } else {
        entry.projGroup.rotation.set(Math.sin(timeSec * 6 + e.phase) * 0.18, timeSec * 1.4 + e.phase, timeSec * 15);
      }
    }
  }

  for (const [id, entry] of actors.entries()) {
    if (!aliveIds.has(id)) {
      if (entry.rig) {
        releaseBossRig(scene, entry.type, entry.rig);
      }
      if (entry.projGroup) {
        releaseProjectileGroup(scene, entry.type, entry.projGroup);
      }
      actors.delete(id);
    }
  }
}
