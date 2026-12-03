import type { EnemyEntity } from '../types';
import { beginRoundedRect } from './backdrop';

export function drawHulk(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  const smashLift = e.state === 'telegraph' ? e.telegraphProgress * r * 0.28 : 0;
  const breath = Math.sin(t * 3.8) * r * 0.025;

  if (e.telegraphProgress > 0.06) {
    const a = 0.3 + e.telegraphProgress * 0.65;
    ctx.strokeStyle = `rgba(132, 204, 22, ${a.toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.92, r * (0.95 + e.telegraphProgress * 0.72), r * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(217, 249, 157, ${(a * 0.65).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.92, r * (0.65 + e.telegraphProgress * 0.45), r * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const skinGrad = ctx.createLinearGradient(0, -r * 0.8, 0, r * 0.9);
  skinGrad.addColorStop(0, '#4ade80');
  skinGrad.addColorStop(0.42, '#228b3b');
  skinGrad.addColorStop(1, '#14532d');

  const shadowGreen = '#0f3d1e';
  const outline = '#071a0d';

  ctx.fillStyle = flash ?? skinGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.44, r * 0.48);
  ctx.lineTo(-r * 0.52, r * 0.94);
  ctx.lineTo(-r * 0.16, r * 0.94);
  ctx.lineTo(-r * 0.14, r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(r * 0.14, r * 0.5);
  ctx.lineTo(r * 0.16, r * 0.94);
  ctx.lineTo(r * 0.52, r * 0.94);
  ctx.lineTo(r * 0.44, r * 0.48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flash ?? '#1e1b4b';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, r * 0.24);
  ctx.lineTo(r * 0.48, r * 0.24);
  ctx.lineTo(r * 0.54, r * 0.68);
  ctx.lineTo(r * 0.34, r * 0.58);
  ctx.lineTo(r * 0.18, r * 0.7);
  ctx.lineTo(0, r * 0.54);
  ctx.lineTo(-r * 0.18, r * 0.7);
  ctx.lineTo(-r * 0.34, r * 0.58);
  ctx.lineTo(-r * 0.54, r * 0.68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flash ?? skinGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-r * 0.72, -r * 0.26 + breath);
  ctx.quadraticCurveTo(-r * 0.38, -r * 0.56 + breath, 0, -r * 0.44 + breath);
  ctx.quadraticCurveTo(r * 0.38, -r * 0.56 + breath, r * 0.72, -r * 0.26 + breath);
  ctx.lineTo(r * 0.48, r * 0.28);
  ctx.lineTo(-r * 0.48, r * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.strokeStyle = shadowGreen;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.44, -r * 0.08 + breath);
    ctx.quadraticCurveTo(-r * 0.2, r * 0.04 + breath, 0, -r * 0.08 + breath);
    ctx.quadraticCurveTo(r * 0.2, r * 0.04 + breath, r * 0.44, -r * 0.08 + breath);
    ctx.moveTo(0, -r * 0.34 + breath);
    ctx.lineTo(0, r * 0.22);
    ctx.moveTo(-r * 0.22, r * 0.06);
    ctx.lineTo(r * 0.22, r * 0.06);
    ctx.moveTo(-r * 0.18, r * 0.17);
    ctx.lineTo(r * 0.18, r * 0.17);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(134, 239, 172, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.32 + breath);
    ctx.quadraticCurveTo(-r * 0.34, -r * 0.51 + breath, -r * 0.14, -r * 0.44 + breath);
    ctx.moveTo(r * 0.62, -r * 0.32 + breath);
    ctx.quadraticCurveTo(r * 0.34, -r * 0.51 + breath, r * 0.14, -r * 0.44 + breath);
    ctx.stroke();
  }

  const fistY = r * 0.04 - smashLift + Math.sin(t * 4.6) * r * 0.04;
  for (const dir of [-1, 1]) {
    ctx.fillStyle = flash ?? skinGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(dir * r * 0.58, -r * 0.24 + breath);
    ctx.quadraticCurveTo(dir * r * 0.92, -r * 0.28 + breath, dir * r * 0.94, fistY - r * 0.12);
    ctx.lineTo(dir * r * 0.66, fistY + r * 0.12);
    ctx.quadraticCurveTo(dir * r * 0.56, -r * 0.02, dir * r * 0.48, -r * 0.02);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ?? '#32a847';
    ctx.beginPath();
    ctx.moveTo(dir * r * 0.64, fistY - r * 0.18);
    ctx.lineTo(dir * r * 0.98, fistY - r * 0.14);
    ctx.lineTo(dir * r * 1.02, fistY + r * 0.14);
    ctx.lineTo(dir * r * 0.68, fistY + r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.strokeStyle = e.telegraphProgress > 0.1 ? '#bef264' : shadowGreen;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dir * r * 0.72, fistY + r * 0.02);
      ctx.lineTo(dir * r * 0.96, fistY + r * 0.02);
      ctx.stroke();
    }
  }

  ctx.fillStyle = flash ?? skinGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-r * 0.24, -r * 0.68 + breath);
  ctx.lineTo(r * 0.24, -r * 0.68 + breath);
  ctx.lineTo(r * 0.28, -r * 0.42 + breath);
  ctx.lineTo(r * 0.17, -r * 0.28 + breath);
  ctx.lineTo(-r * 0.17, -r * 0.28 + breath);
  ctx.lineTo(-r * 0.28, -r * 0.42 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(-r * 0.28, -r * 0.56 + breath);
    ctx.lineTo(-r * 0.24, -r * 0.78 + breath);
    ctx.lineTo(-r * 0.08, -r * 0.84 + breath);
    ctx.lineTo(r * 0.08, -r * 0.84 + breath);
    ctx.lineTo(r * 0.24, -r * 0.78 + breath);
    ctx.lineTo(r * 0.28, -r * 0.56 + breath);
    ctx.lineTo(r * 0.12, -r * 0.64 + breath);
    ctx.lineTo(0, -r * 0.58 + breath);
    ctx.lineTo(-r * 0.12, -r * 0.64 + breath);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#071a0d';
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, -r * 0.56 + breath);
    ctx.lineTo(0, -r * 0.5 + breath);
    ctx.lineTo(r * 0.2, -r * 0.56 + breath);
    ctx.lineTo(r * 0.18, -r * 0.48 + breath);
    ctx.lineTo(-r * 0.18, -r * 0.48 + breath);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#d9f99d';
    ctx.fillRect(-r * 0.15, -r * 0.52 + breath, r * 0.09, r * 0.045);
    ctx.fillRect(r * 0.06, -r * 0.52 + breath, r * 0.09, r * 0.045);

    ctx.fillStyle = '#071a0d';
    beginRoundedRect(ctx, -r * 0.14, -r * 0.4 + breath, r * 0.28, r * 0.095, 3);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-r * 0.11, -r * 0.385 + breath, r * 0.22, r * 0.038);
    ctx.fillRect(-r * 0.1, -r * 0.335 + breath, r * 0.2, r * 0.025);
  }
}

export function drawThrownStone(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  ctx.rotate(t * 4.2 + e.phase);
  const rockGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r * 1.1);
  rockGrad.addColorStop(0, '#94a3b8');
  rockGrad.addColorStop(0.55, '#475569');
  rockGrad.addColorStop(1, '#1e293b');

  ctx.fillStyle = flash ?? rockGrad;
  ctx.strokeStyle = flash ?? '#0f172a';
  ctx.lineWidth = 2.8;

  ctx.beginPath();
  const pts = 8;
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rad = r * (i % 2 === 0 ? 1.04 : 0.78);
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.3);
    ctx.lineTo(-r * 0.1, -r * 0.72);
    ctx.lineTo(r * 0.28, -r * 0.2);
    ctx.lineTo(-r * 0.15, r * 0.06);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.36, -r * 0.18);
    ctx.lineTo(r * 0.08, 0.04 * r);
    ctx.lineTo(r * 0.38, r * 0.28);
    ctx.stroke();
  }

  if (e.scale > 0.88 && e.state !== 'deflected') {
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 2.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
