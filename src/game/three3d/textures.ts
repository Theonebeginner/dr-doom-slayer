import * as THREE from 'three';
import { resolveVfxUrl, VFX_SPRITE_FILES, type VfxSpriteKey } from '../vfxTextures';
import { createAtmosphereTextures } from './atmosphereTextures';
import { createFlagstoneTextures, createStoneAndMetalTextures } from './surfaceTextures';

export type VfxTextureMap = Partial<Record<VfxSpriteKey, THREE.Texture>>;

export interface CitadelTextureSet {
  floorColor: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  stormSkyColor: THREE.CanvasTexture;
  mistBand: THREE.CanvasTexture;
  vfx: VfxTextureMap;
  pbrLoaded: THREE.Texture[];
  dispose: () => void;
}

const CITADEL_EXTRA_VFX: Partial<Record<VfxSpriteKey, string>> = {
  spark: 'textures/vfx/spark.png',
  flare: 'textures/vfx/lensflare0.png',
  magicRune: 'textures/vfx/eldritch_ring.png',
  circle: 'textures/vfx/disc.png',
  scorch: 'textures/vfx/lensflare3.png',
  magicStar: 'textures/vfx/explosion_sheet.png',
};

function loadVfxTextures(aniso: number): VfxTextureMap {
  const vfx: VfxTextureMap = {};
  if (typeof window === 'undefined') return vfx;
  const loader = new THREE.TextureLoader();
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  const keys = Object.keys(VFX_SPRITE_FILES) as VfxSpriteKey[];
  for (const key of keys) {
    const customRel = CITADEL_EXTRA_VFX[key];
    const tex = loader.load(customRel ? `${base}${customRel}` : resolveVfxUrl(key));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = aniso;
    vfx[key] = tex;
  }
  return vfx;
}

function loadRepeatTex(
  loader: THREE.TextureLoader,
  url: string,
  rx: number,
  ry: number,
  aniso: number,
  srgb: boolean,
  bucket: THREE.Texture[]
): THREE.Texture {
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = aniso;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  bucket.push(tex);
  return tex;
}

export function applyCitadelPbrMaps(
  floorMat: THREE.MeshStandardMaterial,
  wallMat: THREE.MeshStandardMaterial,
  pillarMat: THREE.MeshStandardMaterial,
  aniso: number,
  bucket: THREE.Texture[]
): void {
  if (typeof window === 'undefined') return;
  const loader = new THREE.TextureLoader();
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  const pbrBase = `${base}textures/citadel/`;

  floorMat.map = loadRepeatTex(loader, `${pbrBase}floor_diff.jpg`, 7, 9, aniso, true, bucket);
  floorMat.normalMap = loadRepeatTex(loader, `${pbrBase}floor_nor.jpg`, 7, 9, aniso, false, bucket);
  floorMat.roughnessMap = loadRepeatTex(loader, `${pbrBase}floor_rough.jpg`, 7, 9, aniso, false, bucket);
  floorMat.roughness = 0.72;
  floorMat.metalness = 0.05;
  floorMat.envMapIntensity = 0.14;
  floorMat.color.setHex(0xb8c9bf);
  floorMat.needsUpdate = true;

  wallMat.map = loadRepeatTex(loader, `${pbrBase}wall_diff.jpg`, 6, 3, aniso, true, bucket);
  wallMat.normalMap = loadRepeatTex(loader, `${pbrBase}wall_nor.jpg`, 6, 3, aniso, false, bucket);
  wallMat.roughnessMap = loadRepeatTex(loader, `${pbrBase}wall_rough.jpg`, 6, 3, aniso, false, bucket);
  wallMat.roughness = 0.94;
  wallMat.metalness = 0.02;
  wallMat.envMapIntensity = 0.22;
  wallMat.color.setHex(0x86968c);
  wallMat.needsUpdate = true;

  pillarMat.map = loadRepeatTex(loader, `${pbrBase}pillar_diff.jpg`, 2, 4, aniso, true, bucket);
  pillarMat.normalMap = loadRepeatTex(loader, `${pbrBase}pillar_nor.jpg`, 2, 4, aniso, false, bucket);
  pillarMat.roughnessMap = loadRepeatTex(loader, `${pbrBase}pillar_rough.jpg`, 2, 4, aniso, false, bucket);
  pillarMat.roughness = 0.9;
  pillarMat.metalness = 0.04;
  pillarMat.envMapIntensity = 0.28;
  pillarMat.color.setHex(0x98a69d);
  pillarMat.needsUpdate = true;
}

export function createCitadelTextures(maxAnisotropy: number): CitadelTextureSet {
  const aniso = Math.max(1, Math.min(2, maxAnisotropy));
  const { floorColor, floorBump } = createFlagstoneTextures(aniso);
  const { stoneColor, stoneBump, metalBump } = createStoneAndMetalTextures(aniso);
  const { contactShadow, smokePuff, stormSkyColor, mistBand } = createAtmosphereTextures(aniso);
  const vfx = loadVfxTextures(aniso);
  const pbrLoaded: THREE.Texture[] = [];

  return {
    floorColor,
    floorBump,
    stoneColor,
    stoneBump,
    metalBump,
    contactShadow,
    smokePuff,
    stormSkyColor,
    mistBand,
    vfx,
    pbrLoaded,
    dispose: () => {
      floorColor.dispose();
      floorBump.dispose();
      stoneColor.dispose();
      stoneBump.dispose();
      metalBump.dispose();
      contactShadow.dispose();
      smokePuff.dispose();
      stormSkyColor.dispose();
      mistBand.dispose();
      for (const tex of pbrLoaded) tex.dispose();
      for (const tex of Object.values(vfx)) tex?.dispose();
    },
  };
}
