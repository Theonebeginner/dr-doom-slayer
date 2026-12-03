import * as THREE from 'three';

export function makeTextureCanvas(size: number, height = size): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = height;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function seededTextureRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createFlagstoneTextures(aniso: number): {
  floorColor: THREE.CanvasTexture;
  floorBump: THREE.CanvasTexture;
} {
  const [floorC, fCtx] = makeTextureCanvas(512);
  const [floorBC, fbCtx] = makeTextureCanvas(512);
  const randF = seededTextureRand(1337);

  fCtx.fillStyle = '#09140f';
  fCtx.fillRect(0, 0, 512, 512);
  fbCtx.fillStyle = '#181818';
  fbCtx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const cols = 4;
  const rowH = 512 / rows;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;
      const shade = 34 + Math.floor(randF() * 24);
      const greenTint = Math.floor(randF() * 14);
      fCtx.fillStyle = `rgb(${shade}, ${shade + 8 + greenTint}, ${shade + 4})`;
      fCtx.fillRect(x, y, w, h);

      const bShade = 135 + Math.floor(randF() * 70);
      fbCtx.fillStyle = `rgb(${bShade}, ${bShade}, ${bShade})`;
      fbCtx.fillRect(x + 2, y + 2, w - 4, h - 4);

      fCtx.strokeStyle = 'rgba(134, 239, 172, 0.08)';
      fCtx.lineWidth = 1.5;
      fCtx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      if (randF() > 0.52) {
        const cx = x + randF() * w * 0.7 + w * 0.15;
        const cy = y + randF() * h * 0.7 + h * 0.15;
        const ex = cx + (randF() - 0.5) * 32;
        const ey = cy + (randF() - 0.5) * 24;
        fCtx.strokeStyle = 'rgba(4, 10, 7, 0.7)';
        fCtx.lineWidth = 1.4;
        fCtx.beginPath();
        fCtx.moveTo(cx, cy);
        fCtx.lineTo(ex, ey);
        fCtx.stroke();

        fbCtx.strokeStyle = '#222222';
        fbCtx.lineWidth = 2;
        fbCtx.beginPath();
        fbCtx.moveTo(cx, cy);
        fbCtx.lineTo(ex, ey);
        fbCtx.stroke();
      }
    }
  }

  for (let i = 0; i < 2400; i++) {
    const px = randF() * 512;
    const py = randF() * 512;
    fCtx.fillStyle = randF() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
    fCtx.fillRect(px, py, 2, 2);
    const bv = Math.floor(90 + randF() * 140);
    fbCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    fbCtx.fillRect(px, py, 2, 2);
  }

  const floorColor = new THREE.CanvasTexture(floorC);
  floorColor.colorSpace = THREE.SRGBColorSpace;
  floorColor.wrapS = floorColor.wrapT = THREE.RepeatWrapping;
  floorColor.repeat.set(5, 7);
  floorColor.anisotropy = aniso;

  const floorBump = new THREE.CanvasTexture(floorBC);
  floorBump.wrapS = floorBump.wrapT = THREE.RepeatWrapping;
  floorBump.repeat.set(5, 7);
  floorBump.anisotropy = aniso;

  return { floorColor, floorBump };
}

export function createStoneAndMetalTextures(aniso: number): {
  stoneColor: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
} {
  const [stoneC, sCtx] = makeTextureCanvas(256);
  const [stoneBC, sbCtx] = makeTextureCanvas(256);
  const randS = seededTextureRand(4242);

  sCtx.fillStyle = '#1b2620';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#242424';
  sbCtx.fillRect(0, 0, 256, 256);

  const sRows = 8;
  const sRowH = 256 / sRows;
  for (let r = 0; r < sRows; r++) {
    const off = (r % 2) * 42;
    for (let c = -1; c < 4; c++) {
      const x = c * 85 + off + 2;
      const y = r * sRowH + 2;
      const base = 44 + Math.floor(randS() * 20);
      sCtx.fillStyle = `rgb(${base}, ${base + 7}, ${base + 4})`;
      sCtx.fillRect(x, y, 81, sRowH - 4);
      const bVal = 140 + Math.floor(randS() * 75);
      sbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      sbCtx.fillRect(x + 1, y + 1, 79, sRowH - 6);
    }
  }
  for (let i = 0; i < 900; i++) {
    const px = randS() * 256;
    const py = randS() * 256;
    sCtx.fillStyle = randS() > 0.5 ? 'rgba(134,239,172,0.04)' : 'rgba(0,0,0,0.12)';
    sCtx.fillRect(px, py, 2, 2);
  }

  const stoneColor = new THREE.CanvasTexture(stoneC);
  stoneColor.colorSpace = THREE.SRGBColorSpace;
  stoneColor.wrapS = stoneColor.wrapT = THREE.RepeatWrapping;
  stoneColor.repeat.set(2, 4);
  stoneColor.anisotropy = aniso;

  const stoneBump = new THREE.CanvasTexture(stoneBC);
  stoneBump.wrapS = stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.repeat.set(2, 4);
  stoneBump.anisotropy = aniso;

  const [metalC, mCtx] = makeTextureCanvas(256);
  const randM = seededTextureRand(9001);
  mCtx.fillStyle = '#808080';
  mCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 112 + Math.floor(randM() * 34);
    mCtx.fillStyle = `rgb(${v},${v},${v})`;
    mCtx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 180; i++) {
    const y = randM() * 256;
    const v = 85 + Math.floor(randM() * 90);
    mCtx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    mCtx.fillRect(0, y, 256, 1.5);
  }
  const metalBump = new THREE.CanvasTexture(metalC);
  metalBump.wrapS = metalBump.wrapT = THREE.RepeatWrapping;
  metalBump.repeat.set(2, 2);

  return { stoneColor, stoneBump, metalBump };
}
