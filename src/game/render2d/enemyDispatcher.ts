import { miniatureSprites, type MiniatureModelKey, type ProcessedMiniatureSprite } from '../spriteLoader';
import type { EnemyEntity } from '../types';
import { beginRoundedRect } from './backdrop';
import { drawDoctorDoom, drawDoomOrb } from './bossDoom2d';
import { drawHulk, drawThrownStone } from './bossHulk2d';
import { drawStrange, drawLoki, drawEldritchMandala, drawChakra } from './bossStrangeAndLoki2d';
import { drawChaosOrb, drawScarletWitch } from './bossWitch2d';

/**
 * Renders a sculpted miniature character cutout with live breathing,
 * recoil knockback, telegraph charge auras, clone hologram scanlines,
 * and white-gold hit-flash silhouettes.
 */
function drawMiniatureModel(
  ctx: CanvasRenderingContext2D,
  r: number,
  e: EnemyEntity,
  sprite: ProcessedMiniatureSprite,
  t: number
): void {
  const isEcho = e.type === 'loki_clone';

  if (e.type === 'hulk' && e.telegraphProgress > 0.06) {
    const a = 0.35 + e.telegraphProgress * 0.65;
    ctx.strokeStyle = `rgba(132, 204, 22, ${a.toFixed(2)})`;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, r * 1.08, r * (1.0 + e.telegraphProgress * 0.8), r * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.type === 'strange') {
    const handR = r * (0.34 + e.telegraphProgress * 0.18);
    drawEldritchMandala(ctx, r * 0.56, -r * 0.56, handR, t * 3.4);
  } else if (e.type === 'scarlet_witch') {
    ctx.fillStyle = 'rgba(12, 4, 7, 0.48)';
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.16 + Math.sin(t * 5) * 0.06), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(239, 68, 68, ${(0.45 + e.telegraphProgress * 0.5).toFixed(2)})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * (1.06 + e.telegraphProgress * 0.25), t * 2, t * 2 + Math.PI * 1.5);
    ctx.stroke();
  } else if (isEcho) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, r * 1.05, r * 0.82, r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const lunge = e.state === 'telegraph' ? e.telegraphProgress * 0.22 : 0;
  const hitKick = e.hitFlash > 0 ? Math.min(1, e.hitFlash / 0.1) : 0;
  const velTilt = Math.max(-0.24, Math.min(0.24, -e.vx * 0.65));
  const leapSquash = e.type === 'hulk' && lunge > 0.05 ? Math.sin(Math.min(1, lunge) * Math.PI) * 0.14 : 0;
  const breathScaleY = 1 + Math.sin(t * 5.4 + e.phase) * 0.042 + lunge + leapSquash - hitKick * 0.08;
  const breathScaleX = 1 - Math.sin(t * 5.4 + e.phase) * 0.028 + lunge * 0.55 - leapSquash * 0.45 + hitKick * 0.12;
  const tilt =
    velTilt +
    hitKick * (e.side === 'right' ? -0.2 : 0.2) +
    Math.sin(t * 3.4 + e.phase) * (e.type === 'hulk' ? 0.05 : 0.075);

  const targetH = r * (e.isBoss ? 2.52 : 2.28);
  const targetW = targetH * sprite.aspect;

  ctx.save();
  if (isEcho) {
    ctx.globalAlpha *= 0.72 + Math.sin(t * 14 + e.phase) * 0.15;
  }
  const strideBounce = Math.abs(Math.sin(t * (e.type === 'hulk' ? 6.4 : 4.2) + e.phase)) * r * 0.085;
  ctx.translate(0, -hitKick * r * 0.1 - lunge * r * 0.28 - strideBounce);
  ctx.rotate(tilt);
  ctx.scale(breathScaleX, breathScaleY);

  const sourceCanvas = isEcho ? sprite.hologram : sprite.cutout;
  if ((e.type === 'loki' || e.type === 'scarlet_witch') && Math.abs(e.vx) > 0.08) {
    ctx.save();
    ctx.globalAlpha *= 0.28;
    ctx.drawImage(sourceCanvas, -targetW * 0.5 - Math.sign(e.vx) * r * 0.24, -targetH * 0.52, targetW, targetH);
    ctx.restore();
  }
  ctx.drawImage(sourceCanvas, -targetW * 0.5, -targetH * 0.52, targetW, targetH);

  if (e.hitFlash > 0) {
    ctx.globalAlpha = Math.min(0.78, hitKick * 0.78);
    ctx.drawImage(sprite.hitFlash, -targetW * 0.5, -targetH * 0.52, targetW, targetH);
  }

  ctx.restore();
}

export function drawEnemy2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  e: EnemyEntity,
  t: number
): void {
  const cx = px + e.x * pw;
  const cy = py + e.y * ph;
  const baseR = e.radius * Math.min(pw, ph) * e.scale;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = Math.max(
    0.1,
    e.alpha * (e.state === 'ko' ? Math.max(0, e.koTimer / (e.isBoss ? 0.55 : 0.34)) : 1)
  );

  if (e.state === 'ko') {
    ctx.rotate(((e.isBoss ? 0.55 : 0.34) - e.koTimer) * 7);
  } else if (e.state === 'deflected') {
    ctx.rotate(t * 20);
  }

  const flash = e.hitFlash > 0 ? '#ffffff' : null;

  if ((e.isBoss || e.type === 'loki_clone') && e.state !== 'ko') {
    ctx.fillStyle = 'rgba(2, 6, 4, 0.64)';
    ctx.beginPath();
    ctx.ellipse(0, baseR * 1.15, baseR * 0.88, baseR * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const modelKey: MiniatureModelKey | null =
    e.type === 'hulk'
      ? 'hulk'
      : e.type === 'loki' || e.type === 'loki_clone'
        ? 'loki'
        : e.type === 'strange'
          ? 'strange'
          : e.type === 'scarlet_witch'
            ? 'scarlet_witch'
            : null;

  const realModel = modelKey ? miniatureSprites.get(modelKey) : null;

  if (realModel) {
    drawMiniatureModel(ctx, baseR, e, realModel, t);
  } else {
    switch (e.type) {
      case 'hulk':
        drawHulk(ctx, baseR, e, flash, t);
        break;
      case 'stone':
        drawThrownStone(ctx, baseR, e, flash, t);
        break;
      case 'loki':
      case 'loki_clone':
        drawLoki(ctx, baseR, e, flash, t);
        break;
      case 'strange':
        drawStrange(ctx, baseR, e, flash, t);
        break;
      case 'chakra':
        drawChakra(ctx, baseR, e, flash, t);
        break;
      case 'scarlet_witch':
        drawScarletWitch(ctx, baseR, e, flash, t);
        break;
      case 'chaos_orb':
        drawChaosOrb(ctx, baseR, e, flash, t);
        break;
      case 'doctor_doom':
        drawDoctorDoom(ctx, baseR, e, flash, t);
        break;
      case 'doom_orb':
        drawDoomOrb(ctx, baseR, e, flash, t);
        break;
    }
  }

  if (e.isBoss && e.state !== 'ko' && e.maxHp > 1) {
    const barW = Math.max(76, baseR * 1.35);
    const barH = 7;
    const barY = -baseR * 1.48;
    const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
    ctx.save();
    ctx.fillStyle = 'rgba(4, 10, 7, 0.85)';
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
    ctx.lineWidth = 1.5;
    beginRoundedRect(ctx, -barW * 0.5, barY, barW, barH, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ratio > 0.35 ? '#22c55e' : '#ef4444';
    beginRoundedRect(ctx, -barW * 0.5 + 1.5, barY + 1.5, (barW - 3) * ratio, barH - 3, 2);
    ctx.fill();
    ctx.restore();
  }

  if (e.isBoss && e.activeAbilityTag && e.telegraphProgress > 0.08 && e.state !== 'ko') {
    ctx.save();
    ctx.font = '700 13px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#040906';
    ctx.strokeText(e.activeAbilityTag, 0, baseR * 1.38);
    ctx.fillStyle = '#facc15';
    ctx.fillText(e.activeAbilityTag, 0, baseR * 1.38);
    ctx.restore();
  }

  ctx.restore();
}
