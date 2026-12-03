import * as THREE from 'three';
import type { EnemyEntity } from '../types';
import type { ArticulatedBossRig } from './rigFactory';

export function updateBossSpecialFx(
  rig: ArticulatedBossRig,
  e: EnemyEntity,
  timeSec: number,
  lunge: number
): void {
  if (e.type === 'hulk') {
    if (rig.auraRing) {
      const mat = rig.auraRing.material as THREE.MeshBasicMaterial;
      mat.opacity = lunge > 0.04 ? 0.34 + lunge * 0.48 : 0.14;
      rig.auraRing.scale.setScalar(1.0 + lunge * 0.48);
    }
    for (let i = 0; i < rig.fxShockwaves.length; i++) {
      const o = rig.fxShockwaves[i];
      (o.material as THREE.MeshBasicMaterial).opacity = lunge > 0.04 ? (1 - lunge * 0.5) * 0.92 : 0;
      o.scale.setScalar(1.25 + lunge * 2.45);
    }
    return;
  }

  if (e.type === 'loki' || e.type === 'loki_clone') {
    for (let i = 0; i < rig.fxLokiSeals.length; i++) {
      const o = rig.fxLokiSeals[i];
      o.rotation.z = timeSec * (2.6 + lunge * 6);
      o.scale.setScalar(1.35 + lunge * 0.55);
    }
    for (let i = 0; i < rig.fxScepterOrbs.length; i++) {
      rig.fxScepterOrbs[i].scale.setScalar(1 + Math.sin(timeSec * 8) * 0.22 + lunge * 0.9);
    }
    for (let i = 0; i < rig.fxCloneRings.length; i++) {
      const o = rig.fxCloneRings[i];
      o.rotation.z = timeSec * 5.2 + e.phase;
      if (o.userData.baseY === undefined) o.userData.baseY = o.position.y;
      o.position.y = (o.userData.baseY as number) + Math.sin(timeSec * 6 + e.phase) * 0.08;
    }
    if (e.type === 'loki_clone') {
      const shimmer = 0.44 + Math.sin(timeSec * 7.5 + e.phase) * 0.16;
      for (let i = 0; i < rig.hitFlashMeshes.length; i++) {
        if (e.hitFlash <= 0) {
          (rig.hitFlashMeshes[i].material as THREE.MeshStandardMaterial).opacity = shimmer;
        }
      }
    }
    return;
  }

  if (e.type === 'strange') {
    for (let i = 0; i < rig.fxMandalas.length; i++) {
      const o = rig.fxMandalas[i];
      o.rotation.z = timeSec * (4.5 + lunge * 9.5);
      o.scale.setScalar(1.0 + lunge * 0.48 + Math.sin(timeSec * 6) * 0.06);
    }
    for (let i = 0; i < rig.fxSigilGlows.length; i++) {
      rig.fxSigilGlows[i].scale.setScalar(0.88 + Math.sin(timeSec * 7) * 0.22 + lunge * 0.65);
    }
    if (rig.auraRing) {
      rig.auraRing.rotation.z = timeSec * (2.4 + lunge * 4);
      rig.auraRing.scale.setScalar(1.2 + lunge * 0.45);
    }
    return;
  }

  if (e.type === 'scarlet_witch') {
    for (let i = 0; i < rig.fxChaosRibbons.length; i++) {
      const o = rig.fxChaosRibbons[i];
      o.rotation.z = timeSec * (3.2 + lunge * 6.5);
      o.rotation.y = timeSec * 1.9 + e.phase;
      o.scale.setScalar(1.0 + lunge * 0.35 + Math.sin(timeSec * 5) * 0.08);
    }
    if (rig.auraRing) {
      (rig.auraRing.material as THREE.MeshBasicMaterial).opacity = 0.38 + lunge * 0.58;
      rig.auraRing.scale.setScalar(1.25 + Math.sin(timeSec * 5) * 0.14 + lunge * 0.5);
    }
    return;
  }

  for (let i = 0; i < rig.fxDoomHalos.length; i++) {
    const o = rig.fxDoomHalos[i];
    o.rotation.z = timeSec * (2.4 + lunge * 7.5);
    o.scale.setScalar(1.0 + lunge * 0.35 + Math.sin(timeSec * 4) * 0.05);
  }
  for (let i = 0; i < rig.fxDoomOrbits.length; i++) {
    const o = rig.fxDoomOrbits[i];
    o.rotation.z = -timeSec * (3.5 + lunge * 8);
    o.rotation.y = timeSec * 1.6;
  }
  if (rig.auraRing) {
    (rig.auraRing.material as THREE.MeshBasicMaterial).opacity = 0.36 + lunge * 0.55;
    rig.auraRing.scale.setScalar(1.32 + lunge * 0.55);
  }
}
