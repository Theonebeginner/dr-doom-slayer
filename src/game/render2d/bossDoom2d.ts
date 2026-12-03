import type { ArcaneSigilMark, EnemyEntity } from '../types';
import { beginRoundedRect } from './backdrop';

export function drawDoctorDoom(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  if (!flash) {
    const baseGrad = ctx.createLinearGradient(-r * 0.72, r * 0.86, r * 0.72, r * 1.15);
    baseGrad.addColorStop(0, '#334155');
    baseGrad.addColorStop(0.5, '#1e293b');
    baseGrad.addColorStop(1, '#090d14');
    ctx.fillStyle = baseGrad;
    ctx.strokeStyle = '#020604';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, r * 1.0, r * 0.76, r * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.94, r * 0.68, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(34, 197, 94, ${(0.38 + e.telegraphProgress * 0.58).toFixed(2)})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.16 + Math.sin(t * 6) * 0.05), 0, Math.PI * 2);
    ctx.stroke();
  }

  const cloakGrad = ctx.createLinearGradient(-r * 0.7, -r * 0.9, r * 0.7, r * 0.9);
  cloakGrad.addColorStop(0, '#166534');
  cloakGrad.addColorStop(0.45, '#14532d');
  cloakGrad.addColorStop(1, '#052e16');
  ctx.fillStyle = flash ?? cloakGrad;
  ctx.strokeStyle = '#041d0f';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-r * 0.44, -r * 0.74);
  ctx.quadraticCurveTo(0, -r * 1.06, r * 0.44, -r * 0.74);
  ctx.lineTo(r * 0.84, r * 0.92);
  ctx.quadraticCurveTo(0, r * 1.02, -r * 0.84, r * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const steelGrad = ctx.createLinearGradient(-r * 0.5, -r * 0.2, r * 0.5, r * 0.7);
  steelGrad.addColorStop(0, '#cbd5e1');
  steelGrad.addColorStop(0.5, '#64748b');
  steelGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = flash ?? steelGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;
  beginRoundedRect(ctx, -r * 0.46, -r * 0.16, r * 0.92, r * 0.82, 12);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, -r * 0.08);
    ctx.quadraticCurveTo(0, r * 0.06, r * 0.34, -r * 0.08);
    ctx.stroke();

    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-r * 0.34, -r * 0.08, r * 0.11, 0, Math.PI * 2);
    ctx.arc(r * 0.34, -r * 0.08, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#15803d';
    ctx.fillRect(-r * 0.22, r * 0.1, r * 0.44, r * 0.56);
  }

  for (const side of [-1, 1]) {
    ctx.fillStyle = flash ?? steelGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(side * r * 0.7, r * 0.08, r * 0.19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(side * r * 0.7, r * 0.08, r * (0.25 + e.telegraphProgress * 0.14), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(134, 239, 172, 0.35)';
      ctx.beginPath();
      ctx.arc(side * r * 0.7, r * 0.08, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = flash ?? '#041a0d';
  ctx.beginPath();
  ctx.arc(0, -r * 0.48, r * 0.36, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ?? steelGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r * 0.25, -r * 0.66);
  ctx.lineTo(r * 0.25, -r * 0.66);
  ctx.lineTo(r * 0.27, -r * 0.36);
  ctx.lineTo(r * 0.14, -r * 0.2);
  ctx.lineTo(-r * 0.14, -r * 0.2);
  ctx.lineTo(-r * 0.27, -r * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#020604';
    ctx.fillRect(-r * 0.19, -r * 0.54, r * 0.14, r * 0.08);
    ctx.fillRect(r * 0.05, -r * 0.54, r * 0.14, r * 0.08);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(-r * 0.16, -r * 0.52, r * 0.09, r * 0.045);
    ctx.fillRect(r * 0.07, -r * 0.52, r * 0.09, r * 0.045);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    for (let gx = -0.1; gx <= 0.1; gx += 0.05) {
      ctx.beginPath();
      ctx.moveTo(r * gx, -r * 0.36);
      ctx.lineTo(r * gx, -r * 0.24);
      ctx.stroke();
    }
  }
}

export function drawDoomOrb(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  ctx.fillStyle = flash ?? '#052e16';
  ctx.strokeStyle = flash ?? '#4ade80';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flash ?? '#86efac';
  ctx.beginPath();
  ctx.arc(0, 0, r * (0.42 + Math.sin(t * 14 + e.phase) * 0.08), 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#bbf7d0';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = t * 5 + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45);
    ctx.lineTo(Math.cos(a + 0.2) * r * 1.05, Math.sin(a + 0.2) * r * 1.05);
    ctx.stroke();
  }
}

export function drawArcaneSigil(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  m: ArcaneSigilMark,
  t: number
): void {
  const cx = px + m.x * pw;
  const cy = py + m.y * ph;
  const r = m.size * Math.min(pw, ph) * 0.5;
  const fade = Math.min(1, m.life / 0.9);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * 0.8);
  ctx.strokeStyle = `rgba(74, 222, 128, ${(0.58 * fade).toFixed(3)})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2 * m.progress);
  ctx.stroke();

  if (m.progress > 0.5) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.7, 0);
    ctx.lineTo(r * 0.7, 0);
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(0, r * 0.7);
    ctx.stroke();
  }
  ctx.restore();
}
