import type { ParticleSlot } from './types';

export const PARTICLE_POOL_SIZE = 256;

export class ParticlePool {
  readonly slots: ParticleSlot[] = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    life: 0,
    maxLife: 1,
    color: '#4ade80',
    kind: 'spark',
    rot: 0,
    vrot: 0,
  }));

  private cursor = 0;

  spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: ParticleSlot['kind']
  ): void {
    const isHitSparks = kind === 'hit-sparks';
    const isSmoke = kind === 'smoke';
    for (let i = 0; i < count; i++) {
      const slot = this.slots[this.cursor];
      this.cursor = (this.cursor + 1) % PARTICLE_POOL_SIZE;
      const ang = Math.random() * Math.PI * 2;
      const spd = isSmoke
        ? 0.03 + Math.random() * 0.11
        : (isHitSparks ? 0.18 : 0.08) + Math.random() * (isHitSparks ? 0.48 : 0.38);

      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(ang) * spd;
      slot.vy = Math.sin(ang) * spd - (isSmoke ? 0.08 : 0.06);
      slot.size = isSmoke ? 7 + Math.random() * 7 : 2.5 + Math.random() * (isHitSparks ? 4 : 4.5);
      slot.life = isSmoke ? 0.45 + Math.random() * 0.35 : 0.25 + Math.random() * 0.34;
      slot.maxLife = slot.life;
      slot.color = color;
      slot.kind = kind;
      slot.rot = Math.random() * Math.PI * 2;
      slot.vrot = (Math.random() - 0.5) * (isSmoke ? 4 : 14);
    }
  }

  update(dt: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.slots[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.vx *= Math.max(0, 1 - dt * 2.2);
        p.vy -= 0.09 * dt;
        p.size += dt * 9;
      } else {
        const gravity = p.kind === 'hit-sparks' ? 0.72 : 0.42;
        p.vy += gravity * dt;
      }
      p.rot += p.vrot * dt;
    }
  }

  reset(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.slots[i].active = false;
    }
    this.cursor = 0;
  }
}
