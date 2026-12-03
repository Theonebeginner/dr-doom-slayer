export type AudioPack = 'backbencher' | 'tactical';
export type InputMode = 'webcam' | 'mouse';
export type HandPreference = 'auto' | 'right' | 'left';
export type PenColorId = 'blue' | 'black' | 'red' | 'glitter';
export type GameMode = 'backbench' | 'showdown' | 'dual' | 'endless';
export type DifficultyId = 'easy' | 'normal' | 'hard';

export interface DifficultySpec {
  id: DifficultyId;
  label: string;
  description: string;
  hpMult: number;
  speedMult: number;
  telegraphWindowMult: number; // >1 = more time to react; <1 = faster telegraphs
  ammoMax: number;
  scoreMult: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultySpec> = {
  easy: {
    id: 'easy',
    label: 'Story (Easy)',
    description: 'Lower boss HP, 8-shot core, generous block windows',
    hpMult: 0.75,
    speedMult: 0.85,
    telegraphWindowMult: 1.25,
    ammoMax: 8,
    scoreMult: 0.85,
  },
  normal: {
    id: 'normal',
    label: 'Arcade (Normal)',
    description: 'Balanced arcade challenge, 6-shot core',
    hpMult: 1.0,
    speedMult: 1.0,
    telegraphWindowMult: 1.0,
    ammoMax: 6,
    scoreMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Citadel (Hard)',
    description: 'Tankier bosses, faster attacks, 5-shot core, +35% score',
    hpMult: 1.35,
    speedMult: 1.22,
    telegraphWindowMult: 0.78,
    ammoMax: 5,
    scoreMult: 1.35,
  },
};

export interface PenColorSpec {
  id: PenColorId;
  name: string;
  primary: string;
  secondary: string;
  trail: string;
  unlockRequirement: string;
}

export const PEN_COLORS: Record<PenColorId, PenColorSpec> = {
  blue: {
    id: 'blue',
    name: 'Hero Power Sync',
    primary: '#4ade80',
    secondary: '#38bdf8',
    trail: 'rgba(74, 222, 128, 0.42)',
    unlockRequirement: 'Default (matches active hero)',
  },
  black: {
    id: 'black',
    name: 'Citadel Vault',
    primary: '#22c55e',
    secondary: '#86efac',
    trail: 'rgba(34, 197, 94, 0.45)',
    unlockRequirement: 'Reach Round 3 or Score 500',
  },
  red: {
    id: 'red',
    name: 'Rift Core',
    primary: '#ef4444',
    secondary: '#fca5a5',
    trail: 'rgba(239, 68, 68, 0.45)',
    unlockRequirement: 'Reach Round 4 or Win Duel',
  },
  glitter: {
    id: 'glitter',
    name: 'Spectrum Prime',
    primary: '#c084fc',
    secondary: '#facc15',
    trail: 'rgba(192, 132, 252, 0.48)',
    unlockRequirement: 'Defeat Doctor Doom (Round 5)',
  },
};

export interface PersistedProgress {
  highScore: number;
  bestWave: number;
  endlessBestScore: number;
  endlessBestWave: number;
  bestShowdownMs: number | null;
  showdownWins: number;
  dualWieldUnlocked: boolean;
  unlockedPens: PenColorId[];
}

export interface UserSettings {
  inputMode: InputMode;
  audioPack: AudioPack;
  muted: boolean;
  musicEnabled: boolean;
  handPreference: HandPreference;
  sensitivity: number;
  penColor: PenColorId;
  difficulty: DifficultyId;
  hitStopEnabled: boolean;
  screenShakeEnabled: boolean;
  screenShakeIntensity: number; // 0.25 .. 1.5
  mirrorWebcam: boolean;
  oneEuroMinCutoff: number; // 0.5 .. 4.0
  oneEuroBeta: number; // 0.5 .. 6.0
  gestureDebounceFrames: number; // 1 .. 4
}

export interface StoredData {
  settings: UserSettings;
  progress: PersistedProgress;
}

const STORAGE_KEY = 'citadel_gauntlet_save_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  inputMode: 'webcam',
  audioPack: 'tactical',
  muted: false,
  musicEnabled: true,
  handPreference: 'auto',
  sensitivity: 0.9,
  penColor: 'blue',
  difficulty: 'normal',
  hitStopEnabled: true,
  screenShakeEnabled: true,
  screenShakeIntensity: 1.0,
  mirrorWebcam: true,
  oneEuroMinCutoff: 1.6,
  oneEuroBeta: 3.2,
  gestureDebounceFrames: 1,
};

export const DEFAULT_PROGRESS: PersistedProgress = {
  highScore: 0,
  bestWave: 0,
  endlessBestScore: 0,
  endlessBestWave: 0,
  bestShowdownMs: null,
  showdownWins: 0,
  dualWieldUnlocked: false,
  unlockedPens: ['blue'],
};

export function loadStoredData(): StoredData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { settings: { ...DEFAULT_SETTINGS }, progress: { ...DEFAULT_PROGRESS } };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { settings: { ...DEFAULT_SETTINGS }, progress: { ...DEFAULT_PROGRESS } };
    }
    const parsed = JSON.parse(raw) as Partial<StoredData>;
    const unlocked = new Set<PenColorId>(['blue', ...(parsed.progress?.unlockedPens ?? [])]);
    return {
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      progress: {
        ...DEFAULT_PROGRESS,
        ...(parsed.progress ?? {}),
        unlockedPens: Array.from(unlocked),
      },
    };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, progress: { ...DEFAULT_PROGRESS } };
  }
}

export function saveStoredData(data: StoredData): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function computeUnlocks(
  current: PersistedProgress,
  run: {
    mode?: GameMode;
    score: number;
    wave: number;
    showdownWon?: boolean;
    doomDefeated?: boolean;
    bestReactionMs?: number | null;
  }
): { next: PersistedProgress; newlyUnlocked: string[] } {
  const unlocked = new Set<PenColorId>(['blue', ...current.unlockedPens]);
  const newlyUnlocked: string[] = [];

  const roundedScore = Math.round(run.score);
  const isEndless = run.mode === 'endless';
  const nextHighScore = !isEndless ? Math.max(current.highScore, roundedScore) : current.highScore;
  const nextBestWave = !isEndless ? Math.max(current.bestWave, Math.min(5, run.wave)) : current.bestWave;
  const nextEndlessBestScore = isEndless
    ? Math.max(current.endlessBestScore, roundedScore)
    : current.endlessBestScore;
  const nextEndlessBestWave = isEndless
    ? Math.max(current.endlessBestWave, run.wave)
    : current.endlessBestWave;

  const nextShowdownWins = current.showdownWins + (run.showdownWon ? 1 : 0);
  const nextBestMs =
    run.bestReactionMs != null
      ? current.bestShowdownMs == null
        ? Math.round(run.bestReactionMs)
        : Math.min(current.bestShowdownMs, Math.round(run.bestReactionMs))
      : current.bestShowdownMs;

  const coreWaveProgress = Math.max(current.bestWave, Math.min(5, run.wave));
  const coreScoreProgress = Math.max(current.highScore, roundedScore);
  if (!unlocked.has('black') && (coreWaveProgress >= 3 || coreScoreProgress >= 500)) {
    unlocked.add('black');
    newlyUnlocked.push('Citadel Vault Core');
  }
  if (!unlocked.has('red') && (coreWaveProgress >= 4 || nextShowdownWins >= 1)) {
    unlocked.add('red');
    newlyUnlocked.push('Rift Core');
  }

  const beatDoom = Boolean(run.doomDefeated);
  const nextDualWield = current.dualWieldUnlocked || beatDoom;
  if (!current.dualWieldUnlocked && nextDualWield) {
    newlyUnlocked.push('Dual-Wield Rift Mode');
  }
  if (!unlocked.has('glitter') && beatDoom) {
    unlocked.add('glitter');
    newlyUnlocked.push('Spectrum Prime Core');
  }

  return {
    next: {
      highScore: nextHighScore,
      bestWave: nextBestWave,
      endlessBestScore: nextEndlessBestScore,
      endlessBestWave: nextEndlessBestWave,
      bestShowdownMs: nextBestMs,
      showdownWins: nextShowdownWins,
      dualWieldUnlocked: nextDualWield,
      unlockedPens: Array.from(unlocked),
    },
    newlyUnlocked,
  };
}
