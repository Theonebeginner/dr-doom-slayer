import * as THREE from 'three';
import { makeTextureCanvas, seededTextureRand } from './surfaceTextures';

export function createAtmosphereTextures(aniso: number): {
  contactShadow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  stormSkyColor: THREE.CanvasTexture;
  mistBand: THREE.CanvasTexture;
} {
  const [shadC, shCtx] = makeTextureCanvas(128);
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  shGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);

  const [smC, smCtx] = makeTextureCanvas(128);
  const smGrad = smCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  smGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  smGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.45)');
  smGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 128, 128);
  const smokePuff = new THREE.CanvasTexture(smC);
  smokePuff.colorSpace = THREE.SRGBColorSpace;

  const [stormC, stCtx] = makeTextureCanvas(512, 256);
  const randSt = seededTextureRand(4049);
  const skyGrad = stCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0, '#020805');
  skyGrad.addColorStop(0.45, '#072214');
  skyGrad.addColorStop(0.82, '#0e3f25');
  skyGrad.addColorStop(1, '#195e37');
  stCtx.fillStyle = skyGrad;
  stCtx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 64; i++) {
    const cx = randSt() * 512;
    const cy = 28 + randSt() * 195;
    const rx = 55 + randSt() * 80;
    const ry = 18 + randSt() * 28;
    const shade = randSt();
    for (const shift of [-512, 0, 512]) {
      stCtx.save();
      stCtx.translate(cx + shift, cy);
      stCtx.scale(1, ry / rx);
      const cg = stCtx.createRadialGradient(0, 0, 4, 0, 0, rx);
      if (shade > 0.62) {
        cg.addColorStop(0, 'rgba(74, 222, 128, 0.24)');
        cg.addColorStop(0.55, 'rgba(21, 94, 56, 0.16)');
        cg.addColorStop(1, 'rgba(6, 24, 15, 0)');
      } else {
        cg.addColorStop(0, 'rgba(2, 10, 6, 0.45)');
        cg.addColorStop(0.7, 'rgba(5, 22, 13, 0.22)');
        cg.addColorStop(1, 'rgba(5, 22, 13, 0)');
      }
      stCtx.fillStyle = cg;
      stCtx.beginPath();
      stCtx.arc(0, 0, rx, 0, Math.PI * 2);
      stCtx.fill();
      stCtx.restore();
    }
  }

  stCtx.strokeStyle = 'rgba(134, 239, 172, 0.14)';
  stCtx.lineWidth = 1;
  for (let i = 0; i < 90; i++) {
    const rx = randSt() * 512;
    const ry = randSt() * 256;
    const len = 14 + randSt() * 22;
    stCtx.beginPath();
    stCtx.moveTo(rx, ry);
    stCtx.lineTo(rx - 5, ry + len);
    stCtx.stroke();
  }

  const stormSkyColor = new THREE.CanvasTexture(stormC);
  stormSkyColor.colorSpace = THREE.SRGBColorSpace;
  stormSkyColor.wrapS = THREE.RepeatWrapping;
  stormSkyColor.wrapT = THREE.ClampToEdgeWrapping;
  stormSkyColor.anisotropy = aniso;

  const [mistC, mistCtx] = makeTextureCanvas(256);
  const randMist = seededTextureRand(8821);
  mistCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 20; i++) {
    const mx = 40 + randMist() * 176;
    const my = 56 + randMist() * 144;
    const mr = 36 + randMist() * 48;
    const mg = mistCtx.createRadialGradient(mx, my, 4, mx, my, mr);
    mg.addColorStop(0, 'rgba(134, 239, 172, 0.18)');
    mg.addColorStop(0.55, 'rgba(34, 197, 94, 0.08)');
    mg.addColorStop(1, 'rgba(10, 38, 22, 0)');
    mistCtx.fillStyle = mg;
    mistCtx.beginPath();
    mistCtx.arc(mx, my, mr, 0, Math.PI * 2);
    mistCtx.fill();
  }
  const mistBand = new THREE.CanvasTexture(mistC);
  mistBand.colorSpace = THREE.SRGBColorSpace;

  return { contactShadow, smokePuff, stormSkyColor, mistBand };
}
