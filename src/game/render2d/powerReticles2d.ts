import type { PlayerPowerId } from '../types';

const STONE_COLORS = ['#a855f7', '#3b82f6', '#ef4444', '#f97316', '#22c55e', '#facc15'];

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  sides: number,
  radius: number,
  rotRad: number
): void {
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = rotRad + (i * Math.PI * 2) / sides;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawThorReticle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  secondary: string,
  t: number,
  hitFlare: number
): void {
  // Mjolnir / Stormbreaker: crisp Norse diamond frame + diagonal electric lightning chevrons
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.6;
  drawPolygon(ctx, cx, cy, 4, r + 3, Math.PI * 0.25);

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 1.6;
  drawPolygon(ctx, cx, cy, 8, r * 0.66, t * 1.6);

  // Diagonal crackling lightning bolts from the 4 diamond corners
  const sparkReach = 10 + hitFlare * 8;
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * 0.25 + (i * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const py = ca;
    const x0 = cx + ca * (r * 0.72);
    const y0 = cy + sa * (r * 0.72);
    const x1 = cx + ca * (r + sparkReach * 0.45) + px * 3.5;
    const y1 = cy + sa * (r + sparkReach * 0.45) + py * 3.5;
    const x2 = cx + ca * (r + sparkReach * 0.72) - px * 3.0;
    const y2 = cy + sa * (r + sparkReach * 0.72) - py * 3.0;
    const x3 = cx + ca * (r + sparkReach);
    const y3 = cy + sa * (r + sparkReach);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
  }
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 4.2);
  ctx.lineTo(cx + 4.2, cy);
  ctx.lineTo(cx, cy + 4.2);
  ctx.lineTo(cx - 4.2, cy);
  ctx.closePath();
  ctx.fill();
}

function drawIronManReticle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  secondary: string,
  t: number
): void {
  // Mark 85 JARVIS HUD: 4 angular lock-on brackets + rotating degree dial + horizontal telemetry ticks
  const span = r * 0.92;
  const leg = r * 0.44;
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const bx = cx + sx * span;
      const by = cy + sy * span;
      ctx.moveTo(bx - sx * leg, by);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx, by - sy * leg);
    }
  }
  ctx.stroke();

  // Rotating dashed rangefinder ring
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    const a = t * 1.9 + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.62, a, a + 0.34);
    ctx.stroke();
  }

  // Twin horizontal laser range wing-hairs
  ctx.strokeStyle = primary;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - r - 12, cy);
  ctx.lineTo(cx - r * 0.42, cy);
  ctx.moveTo(cx + r * 0.42, cy);
  ctx.lineTo(cx + r + 12, cy);
  ctx.stroke();

  // Crisp glowing repulsor core ring & dot
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 4.4, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCaptainMarvelReticle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  secondary: string,
  t: number
): void {
  // Binary Starfire: radiant 8-point Kree Starforce nova around dual spinning plasma rings
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  const spin = t * 1.4;
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = spin + (i * Math.PI) / 4;
    const longRay = i % 2 === 0;
    const inner = r * (longRay ? 0.36 : 0.62);
    const outer = r + (longRay ? 11 : 5);
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
  }
  ctx.stroke();

  // Golden inner 4-point star
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? 7.5 : 2.6;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

function drawThanosReticle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  secondary: string,
  t: number
): void {
  // Infinity Gauntlet: heavy golden hexagon + trident prongs + 6 orbiting Infinity Stones
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.8;
  drawPolygon(ctx, cx, cy, 6, r + 1, Math.PI / 6);

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.56, t * 2.0, t * 2.0 + Math.PI * 1.5);
  ctx.stroke();

  for (let s = 0; s < 6; s++) {
    const a = t * 1.8 + (s * Math.PI) / 3;
    const sx = cx + Math.cos(a) * (r + 7);
    const sy = cy + Math.sin(a) * (r + 7);
    ctx.fillStyle = STONE_COLORS[s];
    ctx.beginPath();
    ctx.arc(sx, sy, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heavy sovereign crosshair teeth (T-prongs N/E/S/W)
  ctx.strokeStyle = primary;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.35, cy);
  ctx.lineTo(cx + r * 0.35, cy);
  ctx.moveTo(cx, cy - r * 0.35);
  ctx.lineTo(cx, cy + r * 0.35);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSovereignReticle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  secondary: string,
  isSpectrum: boolean,
  t: number
): void {
  // Omni-Gauntlet // Infinity Convergence: counter-rotating mystic Eldritch squares + hexagram + 6 Infinity Stones
  const specColor = isSpectrum ? `hsl(${Math.round((t * 180) % 360)}, 90%, 66%)` : primary;
  ctx.strokeStyle = specColor;
  ctx.lineWidth = 2.5;
  drawPolygon(ctx, cx, cy, 4, r + 2, t * 1.1);

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 2.0;
  drawPolygon(ctx, cx, cy, 4, r + 2, -t * 1.1 + Math.PI * 0.25);

  ctx.strokeStyle = specColor;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.54, 0, Math.PI * 2);
  ctx.stroke();

  for (let s = 0; s < 6; s++) {
    const a = t * 2.3 + (s * Math.PI) / 3;
    ctx.fillStyle = STONE_COLORS[s];
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (r + 8), cy + Math.sin(a) * (r + 8), 3.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHeroPowerReticle(
  ctx: CanvasRenderingContext2D,
  powerId: PlayerPowerId,
  cx: number,
  cy: number,
  radius: number,
  primary: string,
  secondary: string,
  isSpectrum: boolean,
  t: number,
  hitFlare: number
): void {
  if (powerId === 'thor_odin') {
    drawThorReticle(ctx, cx, cy, radius, primary, secondary, t, hitFlare);
  } else if (powerId === 'tony_stark') {
    drawIronManReticle(ctx, cx, cy, radius, primary, secondary, t);
  } else if (powerId === 'captain_marvel') {
    drawCaptainMarvelReticle(ctx, cx, cy, radius, primary, secondary, t);
  } else if (powerId === 'thanos') {
    drawThanosReticle(ctx, cx, cy, radius, primary, secondary, t);
  } else {
    drawSovereignReticle(ctx, cx, cy, radius, primary, secondary, isSpectrum, t);
  }
}
