import * as THREE from 'three';
import { disposeObject3D } from './mathScratch';
import type { CitadelTextureSet } from './textures';

export const MAX_BEAM_POOL = 16;
export const MAX_SMOKE_POOL = 14;
export const MAX_SIGIL_POOL = 10;
export const MAX_PARTICLES_3D = 256;
export const MAX_IMPACT_RINGS = 10;

export const SHARED_QUAD_GEO = new THREE.PlaneGeometry(1, 1);
SHARED_QUAD_GEO.userData.sharedAsset = true;

export const SHARED_SIGIL_GEO = new THREE.PlaneGeometry(2.1, 2.1);
SHARED_SIGIL_GEO.userData.sharedAsset = true;

export interface VfxPoolSet {
  beamMeshes: THREE.Group[];
  impactRings: THREE.Mesh[];
  smokeGroups: THREE.Group[];
  sigilGroups: THREE.Group[];
  sparkQuads: THREE.Mesh[];
  particleMesh: THREE.InstancedMesh;
  sparkTex: THREE.Texture | null;
  traceTex: THREE.Texture | null;
  scorchTex: THREE.Texture | null;
  flareTex: THREE.Texture | null;
}

export function createVfxPools(scene: THREE.Scene, textures: CitadelTextureSet): VfxPoolSet {
  const beamMeshes: THREE.Group[] = [];
  const impactRings: THREE.Mesh[] = [];
  const smokeGroups: THREE.Group[] = [];
  const sigilGroups: THREE.Group[] = [];
  const sparkQuads: THREE.Mesh[] = [];

  const sparkTex = textures.vfx.spark ?? null;
  const traceTex = textures.vfx.trace ?? null;
  const scorchTex = textures.vfx.scorch ?? null;
  const flareTex = textures.vfx.flare ?? null;
  const crackTex = textures.vfx.crack ?? sparkTex;

  for (let i = 0; i < MAX_BEAM_POOL; i++) {
    const bg = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      map: traceTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const p1 = new THREE.Mesh(SHARED_QUAD_GEO, mat);
    const p2 = new THREE.Mesh(SHARED_QUAD_GEO, mat);
    p2.rotation.y = Math.PI / 2;
    bg.add(p1, p2);
    bg.userData.beamMat = mat;
    bg.visible = false;
    scene.add(bg);
    beamMeshes.push(bg);
  }

  for (let i = 0; i < MAX_SMOKE_POOL; i++) {
    const sg = new THREE.Group();
    for (let p = 0; p < 5; p++) {
      const isBlack = p % 2 === 0;
      const sprite = new THREE.Mesh(
        SHARED_QUAD_GEO,
        new THREE.MeshBasicMaterial({
          map: textures.vfx.smoke ?? textures.smokePuff,
          color: isBlack ? 0x16060b : 0xdc2626,
          transparent: true,
          opacity: isBlack ? 0.84 : 0.6,
          depthWrite: false,
        })
      );
      const angle = (p / 5) * Math.PI * 2;
      sprite.position.set(Math.cos(angle) * 0.52, Math.sin(angle) * 0.36, (p - 2) * 0.22);
      const s = 1.55 + (p % 3) * 0.4;
      sprite.scale.set(s, s, 1);
      sg.add(sprite);
    }
    sg.visible = false;
    scene.add(sg);
    smokeGroups.push(sg);
  }

  for (let i = 0; i < MAX_SIGIL_POOL; i++) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      map: textures.vfx.magicRune ?? null,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    g.add(new THREE.Mesh(SHARED_SIGIL_GEO, mat));
    g.visible = false;
    scene.add(g);
    sigilGroups.push(g);
  }

  const partGeo = new THREE.OctahedronGeometry(0.09, 0);
  const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const particleMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES_3D);
  particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  particleMesh.frustumCulled = false;
  particleMesh.count = 0;
  scene.add(particleMesh);

  for (let i = 0; i < MAX_IMPACT_RINGS; i++) {
    const burst = new THREE.Mesh(
      SHARED_QUAD_GEO,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: scorchTex ?? flareTex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    burst.visible = false;
    impactRings.push(burst);
    scene.add(burst);
  }

  for (let i = 0; i < 20; i++) {
    const sq = new THREE.Mesh(
      SHARED_QUAD_GEO,
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: crackTex ?? flareTex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sq.visible = false;
    sparkQuads.push(sq);
    scene.add(sq);
  }

  return {
    beamMeshes,
    impactRings,
    smokeGroups,
    sigilGroups,
    sparkQuads,
    particleMesh,
    sparkTex,
    traceTex,
    scorchTex,
    flareTex,
  };
}

export function disposeVfxPools(scene: THREE.Scene, pools: VfxPoolSet): void {
  for (const r of pools.impactRings) disposeObject3D(scene, r);
  for (const b of pools.beamMeshes) disposeObject3D(scene, b);
  for (const s of pools.smokeGroups) disposeObject3D(scene, s);
  for (const sg of pools.sigilGroups) disposeObject3D(scene, sg);
  for (const sq of pools.sparkQuads) disposeObject3D(scene, sq);
  disposeObject3D(scene, pools.particleMesh);
}
