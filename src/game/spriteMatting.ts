export interface ProcessedMiniatureSprite {
  cutout: HTMLCanvasElement;
  hitFlash: HTMLCanvasElement;
  hologram: HTMLCanvasElement;
  thumbUrl: string;
  width: number;
  height: number;
  aspect: number;
}

export function isBackdropPixel(
  r: number,
  g: number,
  b: number,
  bgR: number,
  bgG: number,
  bgB: number
): boolean {
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const chroma = maxC - minC;
  const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
  return dist < 74 && chroma < 28 && minC > 195;
}

export function isInteriorStudioHolePixel(
  r: number,
  g: number,
  b: number,
  bgR: number,
  bgG: number,
  bgB: number
): boolean {
  const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
  const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
  const chroma = maxC - minC;
  const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
  return dist < 48 && chroma < 18 && minC > 218;
}

const TARGET_PROCESS_SIZE = 320;

export function stripStudioBackdrop(img: HTMLImageElement): ProcessedMiniatureSprite | null {
  if (typeof document === 'undefined') return null;
  const w = TARGET_PROCESS_SIZE;
  const h = TARGET_PROCESS_SIZE;

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const c0 = 0;
  const c1 = (w - 1) * 4;
  const c2 = (h - 1) * w * 4;
  const c3 = ((h - 1) * w + (w - 1)) * 4;
  const bgR = Math.round((data[c0] + data[c1] + data[c2] + data[c3]) * 0.25);
  const bgG = Math.round((data[c0 + 1] + data[c1 + 1] + data[c2 + 1] + data[c3 + 1]) * 0.25);
  const bgB = Math.round((data[c0 + 2] + data[c1 + 2] + data[c2 + 2] + data[c3 + 2]) * 0.25);

  const total = w * h;
  const removed = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const p = y * w + x;
    if (removed[p]) return;
    const o = p * 4;
    if (isBackdropPixel(data[o], data[o + 1], data[o + 2], bgR, bgG, bgB)) {
      removed[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    tryEnqueue(x, 0);
    tryEnqueue(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    tryEnqueue(0, y);
    tryEnqueue(w - 1, y);
  }
  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) tryEnqueue(x - 1, y);
    if (x + 1 < w) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y + 1 < h) tryEnqueue(x, y + 1);
  }

  const visitedHole = new Uint8Array(total);
  const comp = new Int32Array(total);
  const checkHole = (np: number): boolean => {
    if (removed[np] || visitedHole[np]) return false;
    const no = np * 4;
    return isInteriorStudioHolePixel(data[no], data[no + 1], data[no + 2], bgR, bgG, bgB);
  };

  for (let p = 0; p < total; p++) {
    if (!checkHole(p)) continue;
    let cHead = 0;
    let cTail = 0;
    visitedHole[p] = 1;
    comp[cTail++] = p;
    while (cHead < cTail) {
      const cur = comp[cHead++];
      const cx = cur % w;
      const cy = (cur - cx) / w;
      const pushIf = (np: number) => {
        if (checkHole(np)) {
          visitedHole[np] = 1;
          comp[cTail++] = np;
        }
      };
      if (cx > 0) pushIf(cur - 1);
      if (cx + 1 < w) pushIf(cur + 1);
      if (cy > 0) pushIf(cur - w);
      if (cy + 1 < h) pushIf(cur + w);
    }
    if (cTail >= 22) {
      for (let i = 0; i < cTail; i++) removed[comp[i]] = 1;
    }
  }

  for (let p = 0; p < total; p++) {
    if (removed[p]) data[p * 4 + 3] = 0;
  }

  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const p = row + x;
      if (removed[p]) continue;
      const emptyNeighbors = removed[p - 1] + removed[p + 1] + removed[p - w] + removed[p + w];
      if (emptyNeighbors > 0) {
        const o = p * 4;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        const lum = (r + g + b) * 0.3333;
        const maxC = r > g ? (r > b ? r : b) : g > b ? g : b;
        const minC = r < g ? (r < b ? r : b) : g < b ? g : b;
        if (lum > 175 && maxC - minC < 40) {
          const factor = Math.max(0, 1 - (lum - 160) / 88);
          data[o + 3] = Math.round(data[o + 3] * factor * 0.7);
          data[o] = Math.round(r * 0.5);
          data[o + 1] = Math.round(g * 0.54);
          data[o + 2] = Math.round(b * 0.5);
        } else if (emptyNeighbors >= 2) {
          data[o + 3] = Math.round(data[o + 3] * 0.85);
        }
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (data[(row + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return null;
  const pad = 3;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

  const cutout = document.createElement('canvas');
  cutout.width = sw;
  cutout.height = sh;
  const cctx = cutout.getContext('2d');
  if (!cctx) return null;
  cctx.drawImage(work, sx, sy, sw, sh, 0, 0, sw, sh);

  const hitFlash = document.createElement('canvas');
  hitFlash.width = sw;
  hitFlash.height = sh;
  const hctx = hitFlash.getContext('2d');
  if (hctx) {
    hctx.drawImage(cutout, 0, 0);
    hctx.globalCompositeOperation = 'source-in';
    hctx.fillStyle = '#fef9c3';
    hctx.fillRect(0, 0, sw, sh);
  }

  const hologram = document.createElement('canvas');
  hologram.width = sw;
  hologram.height = sh;
  const gctx = hologram.getContext('2d');
  if (gctx) {
    gctx.drawImage(cutout, 0, 0);
    gctx.globalCompositeOperation = 'source-atop';
    gctx.fillStyle = 'rgba(34, 197, 94, 0.44)';
    gctx.fillRect(0, 0, sw, sh);
  }

  const thumb = document.createElement('canvas');
  thumb.width = 80;
  thumb.height = 80;
  const tctx = thumb.getContext('2d');
  let thumbUrl = '';
  if (tctx) {
    const scale = Math.min(76 / sw, 76 / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    tctx.drawImage(cutout, (80 - dw) * 0.5, (80 - dh) * 0.5, dw, dh);
    thumbUrl = thumb.toDataURL('image/png');
  }

  return { cutout, hitFlash, hologram, thumbUrl, width: sw, height: sh, aspect: sw / sh };
}
