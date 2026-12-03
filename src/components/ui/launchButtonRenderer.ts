import {
  computeTaperWidths,
  mapKeyPt,
  PLASMA_COLORS,
  type KeyframeSpec,
  type Pt,
} from './launchButtonKeyframes';

export function drawTaperedPath(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  maxHalfW: number,
  widths: number[],
  fillStyle: string,
  blur: number,
  blurColor: string
): void {
  if (pts.length < 2) return;
  const left: Pt[] = [];
  const right: Pt[] = [];

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const nx = -dy;
    const ny = dx;
    const hw = maxHalfW * widths[i];
    left.push({ x: p.x + nx * hw, y: p.y + ny * hw });
    right.push({ x: p.x - nx * hw, y: p.y - ny * hw });
  }

  ctx.save();
  if (blur > 0) {
    ctx.shadowBlur = blur;
    ctx.shadowColor = blurColor;
  }
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawPlasmaStroke(
  ctx: CanvasRenderingContext2D,
  pts: Pt[],
  widths: number[],
  thickness: number,
  alpha: number
): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  drawTaperedPath(ctx, pts, thickness * 2.45, widths, `rgba(0, 255, 132, ${0.42 * alpha})`, 14, PLASMA_COLORS.greenGlow);
  drawTaperedPath(ctx, pts, thickness * 1.15, widths, `rgba(175, 255, 218, ${0.9 * alpha})`, 5, PLASMA_COLORS.greenMidGlow);
  drawTaperedPath(ctx, pts, thickness * 0.56, widths, `rgba(255, 255, 255, ${0.99 * alpha})`, 0, PLASMA_COLORS.whiteCore);
  ctx.restore();
}

export function renderLightningKeyframe(
  ctx: CanvasRenderingContext2D,
  kf: KeyframeSpec,
  scaleThick: number,
  scaleAlpha: number
): void {
  for (const stroke of kf.strokes) {
    const pts = stroke.map(mapKeyPt);
    const widths = computeTaperWidths(pts.length);
    drawPlasmaStroke(ctx, pts, widths, kf.thickness * scaleThick, Math.min(1, kf.alpha * scaleAlpha));
  }
}
