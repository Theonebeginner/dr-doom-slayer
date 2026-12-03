import type { EnemyEntity, SmokeCloudHazard } from '../types';
import { vfx2dBank } from '../vfxTextures';
import { beginRoundedRect } from './backdrop';

export function drawScarletWitch(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  if (!flash) {
    ctx.fillStyle = 'rgba(15, 5, 8, 0.42)';
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.12 + Math.sin(t * 5) * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 38, 38, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.98 + e.telegraphProgress * 0.25), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = flash ?? '#7f1d1d';
  ctx.strokeStyle = '#180507';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-r * 0.36, -r * 0.22);
  ctx.lineTo(r * 0.36, -r * 0.22);
  ctx.lineTo(r * 0.66, r * 0.86);
  ctx.lineTo(-r * 0.66, r * 0.86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = flash ?? '#dc2626';
  beginRoundedRect(ctx, -r * 0.26, -r * 0.2, r * 0.52, r * 0.62, 8);
  ctx.fill();

  ctx.fillStyle = flash ?? '#f3d7c3';
  ctx.beginPath();
  ctx.arc(0, -r * 0.46, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(0, -r * 0.48, r * 0.25, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();
  }

  ctx.fillStyle = flash ?? '#ef4444';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-r * 0.26, -r * 0.52);
  ctx.lineTo(-r * 0.2, -r * 0.9);
  ctx.lineTo(-r * 0.08, -r * 0.66);
  ctx.lineTo(0, -r * 0.78);
  ctx.lineTo(r * 0.08, -r * 0.66);
  ctx.lineTo(r * 0.2, -r * 0.9);
  ctx.lineTo(r * 0.26, -r * 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(-r * 0.08, -r * 0.46, 3.2, 0, Math.PI * 2);
    ctx.arc(r * 0.08, -r * 0.46, 3.2, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1]) {
      ctx.fillStyle = 'rgba(10, 4, 6, 0.78)';
      ctx.beginPath();
      ctx.arc(side * r * 0.62, r * 0.04, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(side * r * 0.62, r * 0.04, r * (0.18 + Math.sin(t * 10) * 0.04), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

export function drawChaosOrb(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  flash: string | null,
  t: number
): void {
  ctx.fillStyle = flash ?? '#090305';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = flash ?? '#dc2626';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, t * 4, t * 4 + Math.PI * 1.5);
  ctx.stroke();

  ctx.fillStyle = flash ?? '#ef4444';
  ctx.beginPath();
  ctx.arc(0, 0, r * (0.38 + Math.sin(t * 12 + e.phase) * 0.08), 0, Math.PI * 2);
  ctx.fill();

  if (e.scale > 0.88 && e.state !== 'deflected') {
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.9)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawChaosSmokeCloud(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  c: SmokeCloudHazard,
  t: number
): void {
  const cx = px + c.x * pw;
  const cy = py + c.y * ph;
  const r = c.radius * Math.min(pw, ph);
  const fade = Math.min(1, c.life / 1.2) * Math.min(1, (c.maxLife - c.life) * 2.5 + 0.2);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 0.72 * fade;

  const blackSmoke = vfx2dBank.getTinted('smoke', '#120307');
  const redSmoke = vfx2dBank.getTinted('smoke', '#dc2626');
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + t * 0.45 + c.phase;
    const ox = Math.cos(ang) * r * 0.36;
    const oy = Math.sin(ang) * r * 0.28;
    const puffTex = i % 2 === 0 ? blackSmoke : redSmoke;
    if (puffTex) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(ang + t * (i % 2 === 0 ? 0.6 : -0.8));
      const sz = r * 1.48;
      ctx.drawImage(puffTex, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    } else {
      const g = ctx.createRadialGradient(ox, oy, r * 0.1, ox, oy, r * 0.75);
      g.addColorStop(0, 'rgba(12, 4, 7, 0.85)');
      g.addColorStop(0.55, 'rgba(153, 27, 27, 0.48)');
      g.addColorStop(1, 'rgba(15, 4, 7, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox, oy, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = `rgba(239, 68, 68, ${(0.55 * fade).toFixed(2)})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.48, t * 1.8 + c.phase, t * 1.8 + c.phase + Math.PI * 1.2);
  ctx.stroke();

  ctx.restore();
}
