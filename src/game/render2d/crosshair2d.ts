import type { AimPoint, HitMarkerState, PlayerPowerSpec } from '../types';
import { vfx2dBank } from '../vfxTextures';
import { drawHeroPowerReticle } from './powerReticles2d';

export function drawPowerCrosshair(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  aim: AimPoint,
  power: PlayerPowerSpec,
  primary: string,
  secondary: string,
  trailColor: string,
  isSpectrum: boolean,
  t: number,
  showMissingArrow: boolean,
  hitFlare = 0
): void {
  const cx = px + aim.x * pw;
  const cy = py + aim.y * ph - aim.recoil * 14;

  ctx.save();
  ctx.globalAlpha = aim.detected ? 1 : 0.35;

  if (aim.trail.length > 1) {
    ctx.strokeStyle = trailColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < aim.trail.length; i++) {
      const pt = aim.trail[i];
      const tx = px + pt.x * pw;
      const ty = py + pt.y * ph;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();
  }

  const r = 20 + aim.recoil * 12 + hitFlare * 6;
  drawHeroPowerReticle(ctx, power.id, cx, cy, r, primary, secondary, isSpectrum, t, hitFlare);

  if (showMissingArrow) {
    ctx.globalAlpha = 0.9;
    const toCenterAngle = Math.atan2(py + ph * 0.5 - cy, px + pw * 0.5 - cx);
    ctx.translate(cx, cy);
    ctx.rotate(toCenterAngle);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(56, 0);
    ctx.lineTo(46, -8);
    ctx.moveTo(56, 0);
    ctx.lineTo(46, 8);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawHitMarkers(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  hitMarkers: HitMarkerState[]
): void {
  for (let i = 0; i < hitMarkers.length; i++) {
    const hm = hitMarkers[i];
    if (hm.timer <= 0) continue;
    const progress = 1 - Math.max(0, hm.timer / Math.max(0.01, hm.maxTimer));
    const alpha = Math.max(0, 1 - Math.pow(progress, 1.35));
    const sx = px + hm.x * pw;
    const sy = py + hm.y * ph;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, sy);

    const isCrit = hm.kind === 'crit';
    const isDeflect = hm.kind === 'deflect';
    const burstSprite = vfx2dBank.getTinted(
      isCrit ? 'scorch' : isDeflect ? 'magicRune' : 'flare',
      hm.color
    );
    if (burstSprite) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.rotate(progress * (isDeflect ? 3.2 : 1.4) + i);
      const bSize = (isCrit ? 64 : isDeflect ? 58 : 42) * (0.65 + progress * 0.9);
      ctx.drawImage(burstSprite, -bSize * 0.5, -bSize * 0.5, bSize, bSize);
      ctx.restore();
    }
    const inner = (isCrit ? 7 : 5) + progress * 9;
    const outer = (isCrit ? 19 : 14) + progress * 15;

    if (isCrit || isDeflect) {
      ctx.strokeStyle = isDeflect ? '#38bdf8' : '#facc15';
      ctx.lineWidth = isCrit ? 2.6 : 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, (isCrit ? 13 : 16) + progress * 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    const drawTicks = (lineW: number, style: string) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = lineW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const ang = Math.PI * 0.25 + (k * Math.PI) / 2;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        ctx.moveTo(cos * inner, sin * inner);
        ctx.lineTo(cos * outer, sin * outer);
      }
      ctx.stroke();
    };

    drawTicks(isCrit ? 6.2 : 4.6, 'rgba(4, 9, 6, 0.9)');
    drawTicks(isCrit ? 3.5 : 2.5, hm.color);

    if (isCrit) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-outer - 5, 0);
      ctx.lineTo(-inner - 3, 0);
      ctx.moveTo(inner + 3, 0);
      ctx.lineTo(outer + 5, 0);
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function drawRechargePulse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  progress: number,
  color: string,
  heroName: string
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 18 + progress * 26, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '700 13px "Cinzel", Georgia, serif';
  ctx.fillStyle = '#e6f4ea';
  ctx.textAlign = 'center';
  ctx.fillText(`${heroName.toUpperCase()} CHARGED!`, cx, cy - 30);
  ctx.restore();
}
