import type { EnemyEntity } from '../types';
import { beginRoundedRect } from './backdrop';

export function drawLoki(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  const isEcho = e.type === 'loki_clone';
  const shimmer = isEcho ? 0.78 + Math.sin(t * 14 + e.phase) * 0.16 : 1;
  ctx.globalAlpha *= shimmer;

  ctx.fillStyle = flash ?? (isEcho ? '#166534' : '#15803d');
  ctx.strokeStyle = '#052e16';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, -r * 0.22);
  ctx.lineTo(r * 0.42, -r * 0.22);
  ctx.lineTo(r * 0.68, r * 0.88);
  ctx.lineTo(-r * 0.68, r * 0.88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flash ?? '#0f172a';
  beginRoundedRect(ctx, -r * 0.34, -r * 0.22, r * 0.68, r * 0.82, 10);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-r * 0.26, -r * 0.14);
    ctx.lineTo(0, r * 0.16);
    ctx.lineTo(r * 0.26, -r * 0.14);
    ctx.stroke();
  }

  ctx.strokeStyle = flash ?? '#eab308';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(r * 0.56, -r * 0.55);
  ctx.lineTo(r * 0.48, r * 0.78);
  ctx.stroke();
  ctx.fillStyle = flash ?? (e.telegraphProgress > 0.1 ? '#facc15' : '#38bdf8');
  ctx.beginPath();
  ctx.arc(r * 0.56, -r * 0.6, r * (0.13 + e.telegraphProgress * 0.12), 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = flash ?? '#e2e8f0';
  ctx.strokeStyle = '#052e16';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -r * 0.46, r * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = flash ?? '#facc15';
  ctx.fillStyle = flash ?? '#eab308';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.2, -r * 0.58);
  ctx.quadraticCurveTo(-r * 0.52, -r * 0.95, -r * 0.22, -r * 1.15);
  ctx.moveTo(r * 0.2, -r * 0.58);
  ctx.quadraticCurveTo(r * 0.52, -r * 0.95, r * 0.22, -r * 1.15);
  ctx.stroke();

  ctx.fillRect(-r * 0.24, -r * 0.64, r * 0.48, r * 0.12);

  if (isEcho && !flash) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawEldritchMandala(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  rot: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
  ctx.restore();
}

export function drawStrange(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  const cloakFlutter = Math.sin(t * 4.5) * r * 0.08;

  ctx.fillStyle = flash ?? '#b91c1c';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, -r * 0.62);
  ctx.lineTo(-r * 0.16, -r * 0.36);
  ctx.lineTo(r * 0.16, -r * 0.36);
  ctx.lineTo(r * 0.42, -r * 0.62);
  ctx.lineTo(r * 0.74 + cloakFlutter, r * 0.85);
  ctx.lineTo(-r * 0.74 + cloakFlutter, r * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flash ?? '#1e3a8a';
  beginRoundedRect(ctx, -r * 0.34, -r * 0.22, r * 0.68, r * 0.82, 10);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(0, -r * 0.06, r * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.06, r * 0.08, r * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = flash ?? '#f1d2b6';
  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -r * 0.46, r * 0.23, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -r * 0.52, r * 0.23, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-r * 0.24, -r * 0.52, r * 0.07, r * 0.1);
    ctx.fillRect(r * 0.17, -r * 0.52, r * 0.07, r * 0.1);
  }

  const handR = r * (0.24 + e.telegraphProgress * 0.14);
  drawEldritchMandala(ctx, -r * 0.66, r * 0.04, handR, t * 3.2);
  drawEldritchMandala(ctx, r * 0.66, r * 0.04, handR, -t * 3.2);
}

export function drawChakra(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  ctx.rotate(t * 7.5 + e.phase);

  ctx.fillStyle = flash ? 'rgba(255,255,255,0.85)' : 'rgba(249, 115, 22, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = flash ?? '#f97316';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = flash ?? '#fde047';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  const sq = r * 0.7;
  ctx.strokeRect(-sq * 0.5, -sq * 0.5, sq, sq);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-sq * 0.5, -sq * 0.5, sq, sq);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.lineTo(Math.cos(a) * r * 1.06, Math.sin(a) * r * 1.06);
    ctx.stroke();
  }

  if (e.scale > 0.88 && e.state !== 'deflected') {
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
