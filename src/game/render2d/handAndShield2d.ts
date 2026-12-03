import type { Landmark3D } from '../../vision/gestureEngine';
import type { PlayerPowerSpec } from '../types';
import { beginRoundedRect } from './backdrop';

const HAND_CONNECTIONS: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export function drawArcaneHandPolygon(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  lm: Landmark3D[],
  powerColor: string
): void {
  if (lm.length < 21) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const fullHandPolyIndices = [0, 1, 2, 3, 4, 8, 12, 16, 20, 17];
  ctx.fillStyle = 'rgba(34, 197, 94, 0.10)';
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.42)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  fullHandPolyIndices.forEach((idx, i) => {
    const sx = px + lm[idx].x * pw;
    const sy = py + lm[idx].y * ph;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  const palmIndices = [0, 1, 2, 5, 9, 13, 17];
  ctx.fillStyle = 'rgba(16, 185, 129, 0.12)';
  ctx.beginPath();
  palmIndices.forEach((idx, i) => {
    const sx = px + lm[idx].x * pw;
    const sy = py + lm[idx].y * ph;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(74, 222, 128, 0.18)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.moveTo(px + lm[a].x * pw, py + lm[a].y * ph);
    ctx.lineTo(px + lm[b].x * pw, py + lm[b].y * ph);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(134, 239, 172, 0.52)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS) {
    ctx.moveTo(px + lm[a].x * pw, py + lm[a].y * ph);
    ctx.lineTo(px + lm[b].x * pw, py + lm[b].y * ph);
  }
  ctx.stroke();

  for (let i = 0; i < 21; i++) {
    const sx = px + lm[i].x * pw;
    const sy = py + lm[i].y * ph;
    const isAimTip = i === 8;
    const isThumbTip = i === 4;
    ctx.fillStyle = isAimTip
      ? powerColor
      : isThumbTip
        ? '#f87171'
        : 'rgba(134, 239, 172, 0.55)';
    ctx.beginPath();
    ctx.arc(sx, sy, isAimTip ? 6 : isThumbTip ? 5.2 : 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawHeroShield(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  power: PlayerPowerSpec,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = power.trailColor;
  ctx.strokeStyle = power.primaryColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + t * 0.6;
    const rx = Math.cos(a) * size;
    const ry = Math.sin(a) * size;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = power.secondaryColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '700 12px "Cinzel", Georgia, serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#040906';
  ctx.strokeText(power.shieldName.toUpperCase(), 0, 4);
  ctx.fillText(power.shieldName.toUpperCase(), 0, 4);

  ctx.restore();
}

export function drawShowdownHolsterBox(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  holstered: boolean,
  isDrawPhase: boolean
): void {
  const bw = Math.min(360, pw * 0.34);
  const bh = 68;
  const bx = px + pw * 0.5 - bw * 0.5;
  const by = py + ph - bh - 20;

  ctx.save();
  ctx.fillStyle = isDrawPhase
    ? 'rgba(220, 38, 38, 0.24)'
    : holstered
      ? 'rgba(34, 197, 94, 0.24)'
      : 'rgba(10, 20, 14, 0.72)';
  ctx.strokeStyle = isDrawPhase ? '#ef4444' : holstered ? '#4ade80' : '#86efac';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 5]);
  beginRoundedRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.fillText(
    isDrawPhase
      ? 'DRAW NOW! FIRE!'
      : holstered
        ? 'HOLSTERED — WAIT FOR THUNDER BELL...'
        : 'HOLSTER ZONE (Drop hand / Hover here / Hold Q)',
    bx + bw * 0.5,
    by + bh * 0.5 + 5
  );
  ctx.restore();
}
