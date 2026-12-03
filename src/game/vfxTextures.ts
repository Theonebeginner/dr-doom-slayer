export type VfxSpriteKey =
  | 'spark'
  | 'crack'
  | 'magicRune'
  | 'magicStar'
  | 'smoke'
  | 'scorch'
  | 'circle'
  | 'flare'
  | 'twirl'
  | 'trace';

export const VFX_SPRITE_FILES: Record<VfxSpriteKey, string> = {
  spark: 'spark_06.png',
  crack: 'spark_07.png',
  magicRune: 'magic_03.png',
  magicStar: 'magic_05.png',
  smoke: 'smoke_07.png',
  scorch: 'scorch_02.png',
  circle: 'circle_05.png',
  flare: 'flare_01.png',
  twirl: 'twirl_02.png',
  trace: 'trace_06.png',
};

export function resolveVfxUrl(key: VfxSpriteKey): string {
  const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');
  return `${base}vfx/${VFX_SPRITE_FILES[key]}`;
}

class Vfx2DBank {
  private readonly images = new Map<VfxSpriteKey, HTMLImageElement>();
  private readonly tintedCache = new Map<string, HTMLCanvasElement>();
  private initialized = false;

  preload(): void {
    if (this.initialized || typeof Image === 'undefined') return;
    this.initialized = true;

    const keys = Object.keys(VFX_SPRITE_FILES) as VfxSpriteKey[];
    for (const key of keys) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        this.images.set(key, img);
      };
      img.src = resolveVfxUrl(key);
    }
  }

  get(key: VfxSpriteKey): HTMLImageElement | null {
    const img = this.images.get(key);
    if (!img || !img.complete || img.naturalWidth <= 0) return null;
    return img;
  }

  getTinted(key: VfxSpriteKey, color: string): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const img = this.get(key);
    if (!img) return null;

    const cacheKey = `${key}:${color}`;
    const existing = this.tintedCache.get(cacheKey);
    if (existing) return existing;

    if (this.tintedCache.size >= 64) {
      const oldestKey = this.tintedCache.keys().next().value;
      if (oldestKey) this.tintedCache.delete(oldestKey);
    }

    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, size, size);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);

    this.tintedCache.set(cacheKey, canvas);
    return canvas;
  }
}

export const vfx2dBank = new Vfx2DBank();
