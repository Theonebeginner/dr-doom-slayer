import * as THREE from 'three';
import { _color, _mat4, _quat, _scale, _up, _v3B } from './mathScratch';
import type { CitadelTextureSet } from './textures';

export const MAX_BRAZIER_EMBERS = 18;

const EMBER_ORIGINS: ReadonlyArray<[number, number]> = [
  [-6.2, -3.5],
  [6.2, -3.5],
  [-6.2, -12.0],
  [6.2, -12.0],
];

export interface CathedralAtmosphereProps {
  stormBackLight: THREE.PointLight;
  stormSkyMat: THREE.MeshBasicMaterial;
  skyLightningBolts: THREE.Line[];
  mistPlanes: THREE.Mesh[];
  brazierLights: THREE.PointLight[];
  brazierFlames: THREE.Mesh[];
  emberMesh: THREE.InstancedMesh;
}

export function buildCathedralAtmosphere(
  scene: THREE.Scene,
  textures: CitadelTextureSet
): CathedralAtmosphereProps {
  const stormBackLight = new THREE.PointLight(0x4ade80, 2.4, 30, 1.8);
  stormBackLight.position.set(0, 7.5, -16.5);
  scene.add(stormBackLight);

  const stormSkyMat = new THREE.MeshBasicMaterial({
    color: 0xc6f6d5,
    map: textures.stormSkyColor,
  });
  const stormPlane = new THREE.Mesh(new THREE.PlaneGeometry(18, 13.5), stormSkyMat);
  stormPlane.position.set(0, 7.2, -20.2);
  scene.add(stormPlane);

  const skyLightningBolts: THREE.Line[] = [];
  const boltOffsets = [-5.2, -1.7, 1.8, 5.1];
  for (let b = 0; b < boltOffsets.length; b++) {
    const pts: THREE.Vector3[] = [];
    let curX = boltOffsets[b];
    let curY = 12.8;
    for (let s = 0; s <= 7; s++) {
      pts.push(new THREE.Vector3(curX, curY, -19.55));
      curX += (b % 2 === 0 ? 1 : -1) * 0.45 + Math.sin(s * 3.1 + b * 2) * 0.65;
      curY -= 1.5;
    }
    const boltLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({
        color: b % 2 === 0 ? 0xa7f3d0 : 0x5eead4,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    boltLine.visible = false;
    skyLightningBolts.push(boltLine);
    scene.add(boltLine);
  }

  const mistPlanes: THREE.Mesh[] = [];
  for (let m = 0; m < 2; m++) {
    const mistPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 18),
      new THREE.MeshBasicMaterial({
        map: textures.vfx.smoke ?? textures.mistBand,
        color: 0x22c55e,
        transparent: true,
        opacity: m === 0 ? 0.05 : 0.03,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mistPlane.rotation.x = -Math.PI / 2;
    mistPlane.position.set(0, m === 0 ? 0.22 : 0.44, m === 0 ? -5.8 : -11.8);
    mistPlanes.push(mistPlane);
    scene.add(mistPlane);
  }

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.88, roughness: 0.34 });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.84,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xdcfce7,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const brazierLights: THREE.PointLight[] = [];
  const brazierFlames: THREE.Mesh[] = [];
  const brazierSpots: Array<[number, number, boolean]> = [
    [-6.2, -3.5, false],
    [6.2, -3.5, false],
    [-6.2, -12.0, false],
    [6.2, -12.0, false],
  ];

  for (const [bx, bz, hasLight] of brazierSpots) {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 0, bz);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 1.7, 8), ironMat);
    stand.position.y = 0.85;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.24, 0.42, 10), ironMat);
    bowl.position.y = 1.82;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.15, 7), flameMat);
    flame.position.y = 2.46;
    const flameCore = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.65, 6), flameCoreMat);
    flameCore.position.y = 2.34;
    bGroup.add(stand, bowl, flame, flameCore);
    brazierFlames.push(flame);
    scene.add(bGroup);

    if (hasLight) {
      const pt = new THREE.PointLight(0x22c55e, 1.15, 11, 2.0);
      pt.position.set(bx, 3.05, bz);
      scene.add(pt);
      brazierLights.push(pt);
    }
  }

  const emberMesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(0.036, 0),
    new THREE.MeshBasicMaterial({
      color: 0x86efac,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    MAX_BRAZIER_EMBERS
  );
  emberMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  emberMesh.frustumCulled = false;
  scene.add(emberMesh);

  return {
    stormBackLight,
    stormSkyMat,
    skyLightningBolts,
    mistPlanes,
    brazierLights,
    brazierFlames,
    emberMesh,
  };
}

const _stormTarget = new THREE.Color(0xecfdf5);

export function updateCathedralAtmosphere(
  state: CathedralAtmosphereProps & { floorSealMesh: THREE.Mesh },
  textures: CitadelTextureSet,
  timeSec: number,
  wave: number,
  stormActive: boolean
): void {
  const stormBoost = stormActive ? 0.22 : 0;
  const stormFlash = Math.min(
    1,
    Math.pow(Math.max(0, Math.sin(timeSec * 0.35) * Math.sin(timeSec * 1.4)), 6) + stormBoost
  );
  state.stormBackLight.intensity = 1.6 + stormFlash * 2.2;
  state.floorSealMesh.rotation.z = timeSec * 0.1;

  textures.stormSkyColor.offset.x = (timeSec * (0.008 + wave * 0.002)) % 1;
  _color.setHex(0x9ce2b6).lerp(_stormTarget, stormFlash * 0.65);
  state.stormSkyMat.color.copy(_color);

  for (let i = 0; i < state.skyLightningBolts.length; i++) {
    const bolt = state.skyLightningBolts[i];
    const gate = Math.sin(timeSec * (2.2 + i * 0.8) + i * 1.9);
    const active = (stormFlash > 0.28 || wave >= 5) && gate > 0.55;
    bolt.visible = active;
    if (active) {
      (bolt.material as THREE.LineBasicMaterial).opacity = 0.42 + stormFlash * 0.48;
      bolt.position.x = Math.sin(Math.floor(timeSec * 3.5) + i) * 0.35;
    }
  }

  for (let i = 0; i < state.mistPlanes.length; i++) {
    const m = state.mistPlanes[i];
    m.position.x = Math.sin(timeSec * 0.12 + i * 2.4) * 1.8;
    m.position.z = (i === 0 ? -5.8 : -11.8) + Math.cos(timeSec * 0.09 + i) * 0.9;
  }

  for (let i = 0; i < state.brazierFlames.length; i++) {
    const f = state.brazierFlames[i];
    f.scale.set(1, 1 + Math.sin(timeSec * 4.2 + i * 2.1) * 0.12, 1);
    f.rotation.y = timeSec * 1.2 + i;
  }
  for (let i = 0; i < state.brazierLights.length; i++) {
    state.brazierLights[i].intensity = 1.15 + Math.sin(timeSec * 3.8 + i * 1.9) * 0.2 + stormFlash * 0.45;
  }

  for (let i = 0; i < MAX_BRAZIER_EMBERS; i++) {
    const [ox, oz] = EMBER_ORIGINS[i % EMBER_ORIGINS.length];
    const cycle = ((timeSec * (0.42 + (i % 5) * 0.08) + i * 0.19) % 1 + 1) % 1;
    const ex = ox + Math.sin(timeSec * 2.4 + i * 1.7) * (0.18 + cycle * 0.48);
    const ey = 2.4 + cycle * 4.4;
    const ez = oz + Math.cos(timeSec * 1.9 + i * 1.3) * 0.22;
    const es = Math.max(0.05, (1 - cycle) * (0.65 + (i % 3) * 0.25));
    _v3B.set(ex, ey, ez);
    _quat.setFromAxisAngle(_up, timeSec * 3 + i);
    _scale.set(es, es, es);
    _mat4.compose(_v3B, _quat, _scale);
    state.emberMesh.setMatrixAt(i, _mat4);
  }
  state.emberMesh.instanceMatrix.needsUpdate = true;
}
