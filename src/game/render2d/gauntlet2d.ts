import type { AimPoint, PlayerPowerSpec } from '../types';
import { beginRoundedRect } from './backdrop';

/**
 * First-person Hero Power Gauntlet / Weapon anchored in lower-right foreground.
 */
export function drawFirstPersonHeroGauntlet(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  aim: AimPoint,
  power: PlayerPowerSpec,
  primary: string,
  secondary: string,
  t: number
): void {
  const baseX = px + pw * 0.79 + (aim.x - 0.5) * pw * 0.09;
  const baseY = py + ph * 0.96 + aim.recoil * 26 + Math.sin(t * 3.2) * 3.5;
  const targetX = px + aim.x * pw;
  const targetY = py + aim.y * ph;
  const angle = Math.atan2(targetY - baseY, targetX - baseX) + Math.PI * 0.5;
  const clampedAngle = Math.max(-0.52, Math.min(0.42, angle * 0.44));

  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.rotate(clampedAngle);

  const isPulse = power.id === 'tony_stark';
  const isVoid = power.id === 'thanos' || power.id === 'sovereign_all';
  const isSolar = power.id === 'captain_marvel';

  const auraR = 64 + Math.sin(t * 7) * 5 + aim.recoil * 28;
  const auraGrad = ctx.createRadialGradient(0, -64, 6, 0, -64, auraR);
  auraGrad.addColorStop(0, aim.recoil > 0.2 ? '#ffffff' : primary);
  auraGrad.addColorStop(0.45, `${primary}55`);
  auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, -64, auraR, 0, Math.PI * 2);
  ctx.fill();

  const cuffGrad = ctx.createLinearGradient(-44, 0, 44, 0);
  if (isVoid) {
    cuffGrad.addColorStop(0, '#451a03');
    cuffGrad.addColorStop(0.28, '#d97706');
    cuffGrad.addColorStop(0.55, '#fde047');
    cuffGrad.addColorStop(0.82, '#b45309');
    cuffGrad.addColorStop(1, '#451a03');
  } else if (isPulse) {
    cuffGrad.addColorStop(0, '#450a0a');
    cuffGrad.addColorStop(0.25, '#dc2626');
    cuffGrad.addColorStop(0.52, '#f87171');
    cuffGrad.addColorStop(0.78, '#991b1b');
    cuffGrad.addColorStop(1, '#3b0707');
  } else if (isSolar) {
    cuffGrad.addColorStop(0, '#0f172a');
    cuffGrad.addColorStop(0.3, '#1d4ed8');
    cuffGrad.addColorStop(0.55, '#3b82f6');
    cuffGrad.addColorStop(0.82, '#1e3a8a');
    cuffGrad.addColorStop(1, '#090d1a');
  } else {
    cuffGrad.addColorStop(0, '#0f172a');
    cuffGrad.addColorStop(0.28, '#475569');
    cuffGrad.addColorStop(0.52, '#cbd5e1');
    cuffGrad.addColorStop(0.8, '#334155');
    cuffGrad.addColorStop(1, '#090d14');
  }

  const plateGrad = ctx.createLinearGradient(-38, -90, 38, -24);
  if (isVoid) {
    plateGrad.addColorStop(0, '#92400e');
    plateGrad.addColorStop(0.35, '#f59e0b');
    plateGrad.addColorStop(0.6, '#fef08a');
    plateGrad.addColorStop(1, '#78350f');
  } else if (isPulse) {
    plateGrad.addColorStop(0, '#7f1d1d');
    plateGrad.addColorStop(0.35, '#ef4444');
    plateGrad.addColorStop(0.6, '#fbbf24');
    plateGrad.addColorStop(1, '#7f1d1d');
  } else if (isSolar) {
    plateGrad.addColorStop(0, '#92400e');
    plateGrad.addColorStop(0.4, '#f59e0b');
    plateGrad.addColorStop(0.7, '#fde047');
    plateGrad.addColorStop(1, '#78350f');
  } else {
    plateGrad.addColorStop(0, '#1e293b');
    plateGrad.addColorStop(0.4, '#64748b');
    plateGrad.addColorStop(0.65, '#e2e8f0');
    plateGrad.addColorStop(1, '#1e293b');
  }

  ctx.fillStyle = cuffGrad;
  ctx.strokeStyle = '#04080b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-46, 86);
  ctx.lineTo(-34, -22);
  ctx.lineTo(34, -22);
  ctx.lineTo(50, 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0b1117';
  ctx.fillRect(-35, -26, 70, 9);
  ctx.fillStyle = primary;
  ctx.fillRect(-26, -23, 52, 3);

  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -16);
  ctx.lineTo(-24, 72);
  ctx.moveTo(18, -16);
  ctx.lineTo(24, 72);
  ctx.stroke();

  ctx.fillStyle = plateGrad;
  ctx.strokeStyle = '#04080b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-34, -30);
  ctx.quadraticCurveTo(-56, -42, -50, -68);
  ctx.quadraticCurveTo(-40, -74, -32, -56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const fingerXs = [-27, -10, 7, 23];
  const fingerHs = [22, 27, 25, 20];
  for (let i = 0; i < 4; i++) {
    const fx = fingerXs[i];
    const fh = fingerHs[i];
    ctx.fillStyle = plateGrad;
    beginRoundedRect(ctx, fx - 7.5, -88 - fh * 0.55, 15, fh, 5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(fx - 5, -86 - fh * 0.15);
    ctx.lineTo(fx + 5, -86 - fh * 0.15);
    ctx.stroke();
    ctx.strokeStyle = '#04080b';
    ctx.lineWidth = 2.4;
  }

  ctx.fillStyle = plateGrad;
  ctx.beginPath();
  ctx.moveTo(-36, -24);
  ctx.lineTo(-39, -76);
  ctx.quadraticCurveTo(0, -90, 39, -76);
  ctx.lineTo(36, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(-31, -74);
  ctx.quadraticCurveTo(0, -84, 31, -74);
  ctx.lineTo(27, -64);
  ctx.quadraticCurveTo(0, -72, -27, -64);
  ctx.closePath();
  ctx.fill();

  if (isVoid) {
    const knuckleStones = ['#a855f7', '#3b82f6', '#ef4444', '#f97316'];
    for (let i = 0; i < 4; i++) {
      const sx = -24 + i * 16;
      const sy = -72;
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(sx, sy, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = knuckleStones[i];
      ctx.beginPath();
      ctx.arc(sx, sy, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx - 1.5, sy - 1.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(0, -48, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -48, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(-2.5, -51, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(-42, -52, 6.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(-42, -52, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dcfce7';
    ctx.beginPath();
    ctx.arc(-43.5, -53.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#090f16';
    ctx.beginPath();
    ctx.arc(0, -52, 18, 0, Math.PI * 2);
    ctx.fill();

    const coreGrad = ctx.createRadialGradient(0, -52, 2, 0, -52, 15);
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.55, primary);
    coreGrad.addColorStop(1, secondary);
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, -52, 13.5 + Math.sin(t * 10) * 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -52, 17, t * 2.8, t * 2.8 + Math.PI * 1.25);
    ctx.stroke();

    if (!isPulse && !isSolar) {
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-26, -68);
      ctx.lineTo(-10 + Math.sin(t * 28) * 4, -58);
      ctx.lineTo(8 + Math.cos(t * 31) * 4, -66);
      ctx.lineTo(26, -54);
      ctx.stroke();
    }
  }

  ctx.restore();
}
