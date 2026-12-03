import { stripStudioBackdrop, type ProcessedMiniatureSprite } from './spriteMatting';

export {
  isBackdropPixel,
  isInteriorStudioHolePixel,
  type ProcessedMiniatureSprite,
} from './spriteMatting';

export type MiniatureModelKey = 'hulk' | 'loki' | 'strange' | 'scarlet_witch';

export const MINIATURE_MODEL_URLS: Record<MiniatureModelKey, string> = {
  hulk: '/src/assets/images/mini_hulk_model_1796046611745.jpg',
  loki: '/src/assets/images/mini_loki_model_1796046613977.jpg',
  strange: '/src/assets/images/mini_strange_model_1796046614046.jpg',
  scarlet_witch: '/src/assets/images/mini_scarlet_model_1796046613907.jpg',
};

class MiniatureSpriteBank {
  private readonly sprites = new Map<MiniatureModelKey, ProcessedMiniatureSprite>();
  private initialized = false;
  private listeners = new Set<() => void>();

  preload(): void {
    if (this.initialized || typeof Image === 'undefined') return;
    this.initialized = true;

    const keys = Object.keys(MINIATURE_MODEL_URLS) as MiniatureModelKey[];
    keys.forEach((key, index) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.onload = () => {
        window.setTimeout(() => {
          const processed = stripStudioBackdrop(img);
          if (processed) {
            this.sprites.set(key, processed);
            this.listeners.forEach((fn) => fn());
          }
        }, index * 20);
      };
      img.src = MINIATURE_MODEL_URLS[key];
    });
  }

  get(key: MiniatureModelKey): ProcessedMiniatureSprite | null {
    return this.sprites.get(key) ?? null;
  }

  getThumbUrl(key: MiniatureModelKey): string | null {
    return this.sprites.get(key)?.thumbUrl ?? null;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const miniatureSprites = new MiniatureSpriteBank();
