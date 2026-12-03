import * as THREE from 'three';
import type { EnemyType } from '../types';
import { createMiniatureInstance, createMiniatureInstanceSync, type ModelAssetId } from './gltfAssets';
import { clearPlaceholders, disposeTempInstance } from './rigFactory';

export function buildProjectile3D(
  type: EnemyType,
  _stoneColor: THREE.Texture,
  stoneBump: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();
  g.userData.disposed = false;

  let assetId: ModelAssetId = 'stone';
  let targetSize = 1.35;
  let coreColor = 0xa8a29e;
  let auraHex = 0x84cc16;

  if (type === 'stone') {
    assetId = 'stone';
    targetSize = 1.32;
    coreColor = 0x78716c;
    auraHex = 0x84cc16;
  } else if (type === 'chakra') {
    assetId = 'chakra';
    targetSize = 1.48;
    coreColor = 0xfbbf24;
    auraHex = 0xf97316;
  } else if (type === 'chaos_orb') {
    assetId = 'chaos_orb';
    targetSize = 1.38;
    coreColor = 0xef4444;
    auraHex = 0xdc2626;
  } else {
    assetId = 'doom_orb';
    targetSize = 1.42;
    coreColor = 0x4ade80;
    auraHex = 0x22c55e;
  }

  const ph = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 14, 14),
    new THREE.MeshBasicMaterial({
      color: coreColor,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  ph.userData.isLoadingPlaceholder = true;
  g.add(ph);

  if (type === 'chakra') {
    const outerTrail = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.84, 36),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    g.add(outerTrail);
  } else if (type !== 'stone') {
    for (const rot of [
      [0.85, 0.3, 0],
      [-0.75, 0.55, 1.1],
    ]) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.76, 0.035, 8, 32),
        new THREE.MeshBasicMaterial({
          color: auraHex,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      arc.rotation.set(rot[0], rot[1], rot[2]);
      g.add(arc);
    }
  }

  const instOpts = {
    targetSize,
    metalnessBump: type === 'stone' ? stoneBump : null,
    emissiveTint: type === 'stone' ? undefined : { color: auraHex, intensity: 0.42 },
    defaultClip: 'Spin',
  };

  const attachProj = (inst: NonNullable<Awaited<ReturnType<typeof createMiniatureInstance>>>) => {
    if (g.userData.disposed) {
      inst.clipController?.dispose();
      disposeTempInstance(inst.group);
      return;
    }
    clearPlaceholders(g);
    g.add(inst.group);
    g.userData.clipController = inst.clipController;
  };

  const syncInst = createMiniatureInstanceSync(assetId, instOpts);
  if (syncInst) {
    attachProj(syncInst);
  } else {
    void createMiniatureInstance(assetId, instOpts).then((inst) => {
      if (inst) attachProj(inst);
    });
  }

  return g;
}
