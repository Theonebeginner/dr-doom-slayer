import type { SimulationState } from '../rules';
import type { EnemyEntity } from '../types';
import { beginRoundedRect } from './backdrop';
import { drawRechargePulse } from './crosshair2d';

export function drawFrameEffects(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  sim: SimulationState,
  hurtFlash: number,
  screenFlashAlpha: number,
  screenFlashColor: string,
  activePrimary: string,
  heroName: string
): void {
  if (sim.slowMoTimer > 0) {
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)';
    ctx.lineWidth = 10;
    ctx.strokeRect(px + 5, py + 5, pw - 10, ph - 10);
  }

  if (sim.roundTransitionActive) {
    const alpha = Math.sin(Math.min(1, sim.roundTransitionProgress) * Math.PI) * 0.48;
    ctx.fillStyle = `rgba(16, 185, 129, ${alpha.toFixed(3)})`;
    ctx.fillRect(px, py, pw, ph);
  }

  if (screenFlashAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = screenFlashAlpha;
    ctx.fillStyle = screenFlashColor;
    ctx.fillRect(px, py, pw, ph);
    ctx.restore();
  }

  if (sim.reloadAnimTimer > 0) {
    drawRechargePulse(ctx, px + pw - 140, py + ph - 90, 1 - sim.reloadAnimTimer / 0.45, activePrimary, heroName);
  }

  if (hurtFlash > 0) {
    const grad = ctx.createRadialGradient(
      px + pw * 0.5, py + ph * 0.5, Math.min(pw, ph) * 0.25,
      px + pw * 0.5, py + ph * 0.5, Math.max(pw, ph) * 0.68
    );
    grad.addColorStop(0, 'rgba(220, 38, 38, 0)');
    grad.addColorStop(1, `rgba(220, 38, 38, ${(hurtFlash * 0.48).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, pw, ph);
  }
}

export function drawOverlayTargetsAndBars(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  enemies: EnemyEntity[],
  timeSec: number
): void {
  const minDim = Math.min(pw, ph);

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.state === 'ko') continue;
    const ex = px + e.x * pw;
    const ey = py + e.y * ph;
    const baseR = e.radius * minDim * e.scale;

    if (!e.isBoss) {
      if (
        (e.type === 'stone' ||
          e.type === 'chakra' ||
          e.type === 'chaos_orb' ||
          e.type === 'doom_orb') &&
        e.scale >= 0.88
      ) {
        const danger = Math.min(1, (e.scale - 0.88) / 1.1);
        const lockR = baseR * (1.18 + Math.sin(timeSec * 20) * 0.08);
        ctx.save();
        ctx.strokeStyle = danger > 0.55 ? 'rgba(244, 63, 94, 0.92)' : 'rgba(250, 204, 21, 0.82)';
        ctx.lineWidth = 2 + danger * 1.6;
        ctx.beginPath();
        ctx.arc(ex, ey, lockR, 0, Math.PI * 2);
        ctx.stroke();

        const tickOut = lockR + 7;
        const tickIn = lockR - 3;
        ctx.beginPath();
        ctx.moveTo(ex - tickOut, ey);
        ctx.lineTo(ex - tickIn, ey);
        ctx.moveTo(ex + tickIn, ey);
        ctx.lineTo(ex + tickOut, ey);
        ctx.moveTo(ex, ey - tickOut);
        ctx.lineTo(ex, ey - tickIn);
        ctx.moveTo(ex, ey + tickIn);
        ctx.lineTo(ex, ey + tickOut);
        ctx.stroke();
        ctx.restore();
      }
      continue;
    }

    if (e.maxHp > 1) {
      const barW = Math.max(82, baseR * 1.25);
      const barH = 7;
      const barY = ey - baseR * 1.5;
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      ctx.save();
      ctx.fillStyle = 'rgba(4, 10, 7, 0.88)';
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.65)';
      ctx.lineWidth = 1.5;
      beginRoundedRect(ctx, ex - barW * 0.5, barY, barW, barH, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ratio > 0.35 ? '#22c55e' : '#ef4444';
      beginRoundedRect(ctx, ex - barW * 0.5 + 1.5, barY + 1.5, (barW - 3) * ratio, barH - 3, 2);
      ctx.fill();
      ctx.restore();
    }

    if (e.telegraphProgress > 0.14) {
      const urg = Math.min(1, Math.max(0, e.telegraphProgress));
      const shrinkR = baseR * (1.82 - urg * 0.78);
      const pulseA = (0.42 + urg * 0.52).toFixed(2);
      ctx.save();
      ctx.strokeStyle = urg > 0.55 ? `rgba(244, 63, 94, ${pulseA})` : `rgba(250, 204, 21, ${pulseA})`;
      ctx.lineWidth = 2.4 + urg * 2.2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(ex, ey, shrinkR, timeSec * 2.8, timeSec * 2.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      if (urg > 0.45) {
        ctx.font = '800 12px "Chakra Petch", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#040906';
        const warnText = 'SHIELD NOW! [SPACE / PALM]';
        ctx.strokeText(warnText, ex, ey + baseR * 1.48);
        ctx.fillStyle = '#fb7185';
        ctx.fillText(warnText, ex, ey + baseR * 1.48);
      }
      ctx.restore();
    }

    if (e.activeAbilityTag && e.telegraphProgress > 0.08) {
      ctx.save();
      ctx.font = '700 13px "Cinzel", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#040906';
      ctx.strokeText(e.activeAbilityTag, ex, ey + baseR * 1.24);
      ctx.fillStyle = '#facc15';
      ctx.fillText(e.activeAbilityTag, ex, ey + baseR * 1.24);
      ctx.restore();
    }
  }
}
