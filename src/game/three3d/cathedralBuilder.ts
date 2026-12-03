import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  buildCathedralAtmosphere,
  type CathedralAtmosphereProps,
} from './cathedralAtmosphere';
import { applyCitadelPbrMaps, type CitadelTextureSet } from './textures';

export interface CathedralSceneState extends CathedralAtmosphereProps {
  floorSealMesh: THREE.Mesh;
  titleKey: THREE.DirectionalLight;
}

export function buildGothicCathedralScene(
  scene: THREE.Scene,
  textures: CitadelTextureSet,
  _isSoftwareGl: boolean
): CathedralSceneState {
  const hemi = new THREE.HemisphereLight(0x6ee7b7, 0x0b140f, 0.78);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.22);
  keyLight.position.set(6.5, 13.5, 8.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x22c55e, 0.48);
  rimLight.position.set(-4, 8, -14);
  scene.add(rimLight);

  const titleKey = new THREE.DirectionalLight(0xa7f3d0, 0.55);
  titleKey.position.set(-2.6, 4.3, 4.0);
  scene.add(titleKey);

  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.floorColor,
    bumpMap: textures.floorBump,
    bumpScale: 0.06,
    roughness: 0.78,
    metalness: 0.14,
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 44), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -4);
  floor.receiveShadow = true;
  scene.add(floor);

  const sealGroup = new THREE.Group();
  const sealMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const sealOuter = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.62, 48), sealMat);
  sealOuter.rotation.x = -Math.PI / 2;
  sealOuter.position.set(0, 0.025, -6.5);
  const sealInner = new THREE.Mesh(new THREE.RingGeometry(2.15, 2.28, 6), sealMat);
  sealInner.rotation.x = -Math.PI / 2;
  sealInner.position.set(0, 0.025, -6.5);
  sealGroup.add(sealOuter, sealInner);
  scene.add(sealGroup);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.07,
    roughness: 0.86,
    metalness: 0.06,
  });

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneColor,
    bumpMap: textures.stoneBump,
    bumpScale: 0.07,
    roughness: 0.84,
    metalness: 0.08,
  });

  applyCitadelPbrMaps(floorMat, stoneMat, pillarMat, 2, textures.pbrLoaded);

  const darkObsidianMat = new THREE.MeshStandardMaterial({
    color: 0x101c16,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    roughness: 0.45,
    metalness: 0.32,
  });

  const dais1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.36, 5.2), darkObsidianMat);
  dais1.position.set(0, 0.18, -13.2);
  dais1.receiveShadow = true;
  const dais2 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.32, 3.4), darkObsidianMat);
  dais2.position.set(0, 0.52, -13.6);
  dais2.receiveShadow = true;
  scene.add(dais1, dais2);

  const pillarZs = [2.5, -3.5, -9.5, -15.5];
  const plinthGeo = new THREE.BoxGeometry(1.7, 0.9, 1.7);
  const shaftGeo = new THREE.CylinderGeometry(0.56, 0.66, 10.5, 10);
  const capGeo = new THREE.BoxGeometry(1.6, 0.65, 1.6);

  for (const pz of pillarZs) {
    for (const side of [-1, 1]) {
      const col = new THREE.Group();
      col.position.set(side * 7.6, 0, pz);

      const plinth = new THREE.Mesh(plinthGeo, darkObsidianMat);
      plinth.position.y = 0.45;
      const shaft = new THREE.Mesh(shaftGeo, pillarMat);
      shaft.position.y = 5.6;
      const cap = new THREE.Mesh(capGeo, darkObsidianMat);
      cap.position.y = 10.7;

      plinth.castShadow = shaft.castShadow = true;
      plinth.receiveShadow = shaft.receiveShadow = true;
      col.add(plinth, shaft, cap);
      scene.add(col);
    }

    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-7.6, 10.4, pz),
      new THREE.Vector3(-4.2, 13.4, pz),
      new THREE.Vector3(0, 14.8, pz),
      new THREE.Vector3(4.2, 13.4, pz),
      new THREE.Vector3(7.6, 10.4, pz),
    ]);
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(archCurve, 20, 0.42, 8, false), pillarMat));
  }

  // Place Instanced Gothic Iron Lanterns (PolyHaven Lantern_01) with 1x shared GPU instancing on foreground pillars
  if (typeof window !== 'undefined') {
    const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
    const lLoader = new GLTFLoader();
    void lLoader.loadAsync(`${base}models/citadel_lantern.glb`).then((gltf) => {
      const lSpots: Array<[number, number, number]> = [
        [-6.8, 3.8, -3.5], [6.8, 3.8, -3.5],
      ];
      gltf.scene.updateMatrixWorld(true);
      const dummy = new THREE.Object3D();
      const instMatrix = new THREE.Matrix4();
      gltf.scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const inst = new THREE.InstancedMesh(obj.geometry, obj.material, lSpots.length);
        for (let idx = 0; idx < lSpots.length; idx++) {
          const [lx, ly, lz] = lSpots[idx];
          dummy.position.set(lx, ly, lz);
          dummy.scale.setScalar(1.35);
          dummy.updateMatrix();
          instMatrix.multiplyMatrices(dummy.matrix, obj.matrixWorld);
          inst.setMatrixAt(idx, instMatrix);
        }
        inst.instanceMatrix.needsUpdate = true;
        scene.add(inst);
      });
    }).catch(() => {});
  }

  const sideWallGeo = new THREE.BoxGeometry(1.2, 14, 34);
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(sideWallGeo, stoneMat);
    wall.position.set(side * 9.8, 7, -6);
    wall.receiveShadow = true;
    scene.add(wall);
  }

  const backWallLeft = new THREE.Mesh(new THREE.BoxGeometry(5.5, 15, 1.2), stoneMat);
  backWallLeft.position.set(-7.2, 7.5, -18.5);
  const backWallRight = backWallLeft.clone();
  backWallRight.position.x = 7.2;
  const backLintel = new THREE.Mesh(new THREE.BoxGeometry(11, 3.6, 1.2), stoneMat);
  backLintel.position.set(0, 13.2, -18.5);
  const backBase = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 1.2), stoneMat);
  backBase.position.set(0, 1.1, -18.5);
  scene.add(backWallLeft, backWallRight, backLintel, backBase);

  for (const mx of [-2.4, 2.4]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.62, 9.6, 1.1), darkObsidianMat);
    mullion.position.set(mx, 6.8, -18.4);
    scene.add(mullion);
  }

  const atmosphere = buildCathedralAtmosphere(scene, textures);
  return { ...atmosphere, floorSealMesh: sealOuter, titleKey };
}
