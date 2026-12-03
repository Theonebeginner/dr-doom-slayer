export const DOOM_ARENA_BG_URL = '/src/assets/images/doom_arena_bg_1796044115772.jpg';

export function beginRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radii: number | [number, number, number, number]
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radii);
    return;
  }
  const r = Array.isArray(radii) ? Math.max(...radii) : radii;
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export function drawCitadelBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  round: number,
  bgImage: HTMLImageElement | null,
  bgImageLoaded: boolean
): void {
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.25,
    width * 0.08,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.8
  );
  grad.addColorStop(0, '#10291c');
  grad.addColorStop(0.55, '#07120c');
  grad.addColorStop(1, '#030604');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (bgImage && bgImageLoaded && bgImage.naturalWidth > 0) {
    const iw = bgImage.naturalWidth;
    const ih = bgImage.naturalHeight;
    const scale = Math.max(width / iw, height / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (width - dw) * 0.5;
    const dy = (height - dh) * 0.5;
    ctx.drawImage(bgImage, dx, dy, dw, dh);
  }

  const tintByRound: Record<number, string> = {
    1: 'rgba(10, 22, 12, 0.34)',
    2: 'rgba(6, 26, 18, 0.36)',
    3: 'rgba(26, 14, 8, 0.36)',
    4: 'rgba(30, 6, 12, 0.42)',
    5: 'rgba(4, 24, 14, 0.38)',
  };
  ctx.fillStyle = tintByRound[round] ?? 'rgba(5, 14, 9, 0.36)';
  ctx.fillRect(0, 0, width, height);

  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.28,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(2, 6, 4, 0.65)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

export function drawAmbientCitadelLightning(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  isTitle: boolean
): void {
  const cycle = t % 5.2;
  if (cycle < 0.24) {
    const flashAlpha = (1 - cycle / 0.24) * (isTitle ? 0.14 : 0.09);
    ctx.save();
    ctx.fillStyle = `rgba(74, 222, 128, ${flashAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height * 0.55);

    ctx.strokeStyle = `rgba(187, 247, 208, ${(flashAlpha * 3.5).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const bx = width * (0.42 + (Math.floor(t / 5.2) % 3) * 0.08);
    ctx.moveTo(bx, 0);
    ctx.lineTo(bx - 16, height * 0.12);
    ctx.lineTo(bx + 12, height * 0.23);
    ctx.lineTo(bx - 8, height * 0.38);
    ctx.stroke();
    ctx.restore();
  }
}
