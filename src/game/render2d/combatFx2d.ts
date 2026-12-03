import type { BeamTracer, FloatingCallout, ParticleSlot } from '../types';
import { vfx2dBank } from '../vfxTextures';

function strokeJaggedBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments: number,
  jitter: number,
  seed: number
): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  for (let s = 1; s < segments; s++) {
    const f = s / segments;
    const bx = x1 + (x2 - x1) * f;
    const by = y1 + (y2 - y1) * f;
    const offset = Math.sin(seed * 23 + s * 7.3) * jitter;
    ctx.lineTo(bx + offset, by - offset * 0.45);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function drawBeamTracers(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  beams: BeamTracer[],
  t: number
): void {
  for (let i = 0; i < beams.length; i++) {
    const b = beams[i];
    const alpha = Math.max(0, b.life / b.maxLife);
    const x1 = px + b.x1 * pw;
    const y1 = py + b.y1 * ph;
    const x2 = px + b.x2 * pw;
    const y2 = py + b.y2 * ph;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';

    const spriteKey = b.style === 'thor_odin' || b.style === 'sovereign_all' ? 'spark' : 'trace';
    const vfxBeam = vfx2dBank.getTinted(spriteKey, b.color);
    if (vfxBeam) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.translate((x1 + x2) * 0.5, (y1 + y2) * 0.5);
        ctx.rotate(Math.atan2(dy, dx) + Math.PI * 0.5);
        const w = (spriteKey === 'spark' ? 42 : 28) * (0.65 + alpha * 0.6);
        ctx.drawImage(vfxBeam, -w * 0.5, -dist * 0.5, w, dist);
        ctx.restore();
      }
    }

    if (b.style === 'thor_odin' || b.style === 'sovereign_all') {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 10.5 * alpha;
      strokeJaggedBolt(ctx, x1, y1, x2, y2, 8, 22, t + i);
      ctx.strokeStyle = b.secondaryColor;
      ctx.lineWidth = 5.5 * alpha;
      strokeJaggedBolt(ctx, x1, y1, x2, y2, 8, 16, t + i + 3);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8 * alpha;
      strokeJaggedBolt(ctx, x1, y1, x2, y2, 8, 11, t + i);
    } else {
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 12 * alpha;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = b.secondaryColor;
      ctx.lineWidth = 5.5 * alpha;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2 * alpha;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'lighter';
    const muzzleFlare = vfx2dBank.getTinted('flare', b.color);
    if (muzzleFlare) {
      const mSize = 68 * (0.45 + alpha * 0.75);
      ctx.drawImage(muzzleFlare, x1 - mSize * 0.5, y1 - mSize * 0.5, mSize, mSize);
      const hitSize = 86 * (0.5 + alpha * 0.85);
      ctx.drawImage(muzzleFlare, x2 - hitSize * 0.5, y2 - hitSize * 0.5, hitSize, hitSize);
    }
    ctx.restore();
  }
}

export function drawParticles(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  particles: ParticleSlot[]
): void {
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    const alpha = Math.max(0, p.life / p.maxLife);
    const sx = px + p.x * pw;
    const sy = py + p.y * ph;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx, sy);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;

    if (p.kind === 'paper') {
      ctx.fillRect(-p.size, -p.size * 0.7, p.size * 2, p.size * 1.4);
    } else if (p.kind === 'spark' || p.kind === 'hit-sparks') {
      const vfxImg = vfx2dBank.getTinted(p.kind === 'hit-sparks' ? 'crack' : 'flare', p.color);
      if (vfxImg) {
        ctx.globalCompositeOperation = 'lighter';
        if (p.kind === 'hit-sparks') ctx.rotate(Math.atan2(p.vy, p.vx) - p.rot);
        const s = p.size * (p.kind === 'hit-sparks' ? 4.4 : 3.2);
        ctx.drawImage(vfxImg, -s * 0.5, -s * 0.5, s, s);
      } else if (p.kind === 'spark') {
        ctx.beginPath();
        ctx.moveTo(-p.size * 1.6, 0);
        ctx.lineTo(0, -p.size * 0.5);
        ctx.lineTo(p.size * 1.6, 0);
        ctx.lineTo(0, p.size * 0.5);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.rotate(Math.atan2(p.vy, p.vx) - p.rot);
        ctx.fillRect(-p.size * 2.2, -p.size * 0.35, p.size * 4.4, p.size * 0.7);
      }
    } else if (p.kind === 'smoke') {
      ctx.globalAlpha = alpha * 0.5;
      const vfxSmoke = vfx2dBank.getTinted('smoke', p.color);
      if (vfxSmoke) {
        const s = p.size * 3.4;
        ctx.drawImage(vfxSmoke, -s * 0.5, -s * 0.5, s, s);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawCallouts(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  callouts: FloatingCallout[]
): void {
  for (let i = 0; i < callouts.length; i++) {
    const c = callouts[i];
    const t = 1 - c.life / c.maxLife;
    const popScale = 1 + Math.max(0, 1 - t * 4.5) * 0.24;
    const sx = px + c.x * pw;
    const sy = py + c.y * ph - t * 44;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - Math.pow(t, 1.7));
    ctx.font = `800 ${Math.round(20 * c.scale * popScale)}px "Cinzel", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#040906';
    ctx.strokeText(c.text, sx, sy);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, sx, sy);
    ctx.restore();
  }
}
