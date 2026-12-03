import * as THREE from 'three';
import type {
  ArcaneSigilMark,
  BeamTracer,
  HitMarkerState,
  ParticleSlot,
  SmokeCloudHazard,
} from '../types';
import type { HeroGauntletRig } from './models';
import {
  _color,
  _mat4,
  _quat,
  _scale,
  _up,
  _v3A,
  _v3B,
  _v3C,
  normToWorldAtZ,
} from './mathScratch';
import {
  createVfxPools,
  disposeVfxPools,
  MAX_BEAM_POOL,
  MAX_IMPACT_RINGS,
  MAX_PARTICLES_3D,
  MAX_SIGIL_POOL,
  MAX_SMOKE_POOL,
  type VfxPoolSet,
} from './vfxPoolInit';

export { createVfxPools, disposeVfxPools, type VfxPoolSet };

export function hideAllVfxPools(pools: VfxPoolSet): void {
  for (const b of pools.beamMeshes) b.visible = false;
  for (const r of pools.impactRings) r.visible = false;
  for (const s of pools.smokeGroups) s.visible = false;
  for (const sg of pools.sigilGroups) sg.visible = false;
  for (const sq of pools.sparkQuads) sq.visible = false;
  pools.particleMesh.count = 0;
}

export function syncVfxPools(
  pools: VfxPoolSet,
  camera: THREE.PerspectiveCamera,
  gauntletRig: HeroGauntletRig,
  beams: BeamTracer[],
  hitMarkers: HitMarkerState[],
  smokeClouds: SmokeCloudHazard[],
  arcaneMarks: ArcaneSigilMark[],
  particles: ParticleSlot[],
  timeSec: number
): void {
  // Energy Beams from Gauntlet Muzzle to Target
  let beamIdx = 0;
  for (let i = 0; i < beams.length && beamIdx < MAX_BEAM_POOL; i++) {
    const b = beams[i];
    const mesh = pools.beamMeshes[beamIdx++];
    const alpha = Math.max(0, b.life / b.maxLife);

    if (b.x1 < 0.45) {
      normToWorldAtZ(camera, b.x1, b.y1, camera.position.z - 1.4, _v3B);
    } else {
      gauntletRig.muzzleFlash.getWorldPosition(_v3B);
    }
    normToWorldAtZ(camera, b.x2, b.y2, -6.0, _v3C);

    const len = _v3B.distanceTo(_v3C);
    mesh.position.copy(_v3B).lerp(_v3C, 0.5);
    _v3A.subVectors(_v3C, _v3B).normalize();
    _quat.setFromUnitVectors(_up, _v3A);
    mesh.quaternion.copy(_quat);
    const styleMult =
      b.style === 'thanos' || b.style === 'sovereign_all'
        ? 1.48
        : b.style === 'thor_odin'
          ? 1.24 + Math.sin(timeSec * 16 + i * 1.7) * 0.16
          : b.style === 'tony_stark'
            ? 0.72
            : 1.15;
    const isBolt = b.style === 'thor_odin' || b.style === 'sovereign_all';
    const thick = (1.15 + alpha * 1.8) * styleMult * (isBolt ? 1.15 : 1.0);
    mesh.scale.set(thick, len, thick);

    const mat = mesh.userData.beamMat as THREE.MeshBasicMaterial;
    mat.color.set(b.color);
    mat.opacity = Math.min(1, alpha * 1.15);
    mesh.visible = true;
  }
  for (; beamIdx < MAX_BEAM_POOL; beamIdx++) pools.beamMeshes[beamIdx].visible = false;

  // Impact Shockwave Star Bursts
  let ringIdx = 0;
  for (let i = 0; i < hitMarkers.length && ringIdx < MAX_IMPACT_RINGS; i++) {
    const hm = hitMarkers[i];
    if (hm.timer <= 0) continue;
    const ring = pools.impactRings[ringIdx++];
    const progress = 1 - Math.max(0, hm.timer / Math.max(0.01, hm.maxTimer));
    const alpha = Math.max(0, 1 - Math.pow(progress, 1.3));
    const mult = hm.kind === 'crit' ? 2.5 : hm.kind === 'deflect' ? 2.1 : 1.5;

    normToWorldAtZ(camera, hm.x, hm.y, -4.55, _v3B);
    ring.position.copy(_v3B);
    ring.quaternion.copy(camera.quaternion);
    ring.rotateZ(progress * 2.2 + i);
    ring.scale.setScalar((1.25 + progress * 3.6) * mult);

    const mat = ring.material as THREE.MeshBasicMaterial;
    mat.color.set(hm.color);
    mat.opacity = alpha * 0.95;
    ring.visible = true;
  }
  for (; ringIdx < MAX_IMPACT_RINGS; ringIdx++) pools.impactRings[ringIdx].visible = false;

  // Volumetric Red & Black Chaos Smoke Clouds (Round 4)
  let smIdx = 0;
  for (let i = 0; i < smokeClouds.length && smIdx < MAX_SMOKE_POOL; i++) {
    const cloud = smokeClouds[i];
    const sg = pools.smokeGroups[smIdx++];
    const lifeRatio = Math.max(0, Math.min(1, cloud.life / cloud.maxLife));
    const fade = lifeRatio < 0.2 ? lifeRatio / 0.2 : lifeRatio > 0.85 ? (1 - lifeRatio) / 0.15 : 1;

    normToWorldAtZ(camera, cloud.x, cloud.y, -2.2, _v3B);
    sg.position.copy(_v3B);
    sg.lookAt(camera.position);
    sg.scale.setScalar(cloud.radius * 10.5 * (0.85 + Math.sin(timeSec * 3 + cloud.phase) * 0.12));

    for (let c = 0; c < sg.children.length; c++) {
      const puff = sg.children[c] as THREE.Mesh;
      puff.rotation.z = timeSec * (c % 2 === 0 ? 0.8 : -1.1) + cloud.phase + c;
      (puff.material as THREE.MeshBasicMaterial).opacity = (c % 2 === 0 ? 0.8 : 0.56) * fade;
    }
    sg.visible = true;
  }
  for (; smIdx < MAX_SMOKE_POOL; smIdx++) pools.smokeGroups[smIdx].visible = false;

  // Doctor Doom Emerald Arcane Sigils (Round 5)
  let sigIdx = 0;
  for (let i = 0; i < arcaneMarks.length && sigIdx < MAX_SIGIL_POOL; i++) {
    const m = arcaneMarks[i];
    const sg = pools.sigilGroups[sigIdx++];
    normToWorldAtZ(camera, m.x, m.y, -4.5, _v3B);
    sg.position.copy(_v3B);
    sg.lookAt(camera.position);
    sg.rotation.z = timeSec * 2.5 + m.id;
    sg.scale.setScalar(Math.max(0.5, m.size * 8.5));
    sg.visible = true;
  }
  for (; sigIdx < MAX_SIGIL_POOL; sigIdx++) pools.sigilGroups[sigIdx].visible = false;

  // InstancedMesh 3D Debris & Additive Textured VFX Spark Quads
  let pCount = 0;
  let sqIdx = 0;
  for (let i = 0; i < particles.length && pCount < MAX_PARTICLES_3D; i++) {
    const p = particles[i];
    if (!p.active) continue;
    const alpha = Math.max(0, p.life / p.maxLife);
    normToWorldAtZ(camera, p.x, p.y, -4.2, _v3B);
    _quat.setFromAxisAngle(_up, p.rot);
    const ps = Math.max(0.15, (p.size / 6) * alpha * 1.4);
    _scale.set(ps, ps, ps);
    _mat4.compose(_v3B, _quat, _scale);
    pools.particleMesh.setMatrixAt(pCount, _mat4);
    _color.set(p.color);
    pools.particleMesh.setColorAt(pCount, _color);
    pCount++;

    if (sqIdx < pools.sparkQuads.length && (p.kind === 'hit-sparks' || p.kind === 'spark')) {
      const sq = pools.sparkQuads[sqIdx++];
      sq.position.copy(_v3B);
      sq.quaternion.copy(camera.quaternion);
      sq.rotateZ(p.rot);
      sq.scale.setScalar(Math.max(0.28, (p.size / 5) * (0.45 + alpha * 0.85)));
      const smat = sq.material as THREE.MeshBasicMaterial;
      smat.color.set(p.color);
      smat.opacity = alpha * 0.9;
      sq.visible = true;
    }
  }
  for (; sqIdx < pools.sparkQuads.length; sqIdx++) pools.sparkQuads[sqIdx].visible = false;
  pools.particleMesh.count = pCount;
  if (pCount > 0) {
    pools.particleMesh.instanceMatrix.needsUpdate = true;
    if (pools.particleMesh.instanceColor) pools.particleMesh.instanceColor.needsUpdate = true;
  }
}
