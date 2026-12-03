import { Camera, Settings, Swords } from 'lucide-react';
import {
  DIFFICULTIES,
  type DifficultyId,
  type GameMode,
  type PersistedProgress,
  type UserSettings,
} from '../../types/settings';
import type { WebcamSnapshot } from '../../vision/webcamTracker';
import { ArcadeBadge, KeycapHint } from '../ui/ArcadePrimitives';
import { LaunchButton } from '../ui/LaunchButton';

interface TitleScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onStart: () => void;
  onOpenCalibration: () => void;
  onOpenSettings: () => void;
  onSwitchToMouse: () => void;
  progress: PersistedProgress;
  settings: UserSettings;
  webcamSnap: WebcamSnapshot | null;
  webglActive?: boolean;
}

const TITLE_EMBERS: ReadonlyArray<{ left: string; delay: string; dur: string; green: boolean }> = [
  { left: '12%', delay: '0s', dur: '6.4s', green: true },
  { left: '28%', delay: '1.8s', dur: '7.1s', green: false },
  { left: '46%', delay: '0.9s', dur: '6.2s', green: true },
  { left: '65%', delay: '2.5s', dur: '7.3s', green: false },
  { left: '84%', delay: '1.2s', dur: '6.6s', green: true },
];

export function TitleScreen({
  selectedMode,
  onSelectMode,
  onSelectDifficulty,
  onStart,
  onOpenCalibration,
  onOpenSettings,
  onSwitchToMouse,
  progress,
  settings,
  webcamSnap,
  webglActive = true,
}: TitleScreenProps) {
  const cameraReady = webcamSnap?.status === 'ready';
  const cameraBlocked = webcamSnap?.status === 'denied' || webcamSnap?.status === 'error';

  const modeOptions: Array<{ id: GameMode; label: string; locked?: boolean }> = [
    { id: 'backbench', label: '5-Round Gauntlet' },
    { id: 'showdown', label: 'Quick-Draw Duel' },
    { id: 'endless', label: 'Endless Chaos' },
    {
      id: 'dual',
      label: progress.dualWieldUnlocked ? 'Dual-Wield Chaos' : 'Dual-Wield (Beat R5)',
      locked: !progress.dualWieldUnlocked,
    },
  ];

  const difficultyOptions: DifficultyId[] = ['easy', 'normal', 'hard'];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between overflow-hidden bg-transparent text-text p-3 md:p-5">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/30"
      />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {TITLE_EMBERS.map((e, idx) => (
          <span
            key={idx}
            className={`absolute bottom-0 w-1 h-1 rounded-full ${e.green ? 'bg-accent/70' : 'bg-danger/70'
              }`}
            style={{
              left: e.left,
              animation: `ember-rise ${e.dur} linear ${e.delay} infinite`,
            }}
          />
        ))}
      </div>

      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-2.5 liquid-glass-subtle rounded-2xl">
        <div className="flex items-center gap-3">
          <Swords className="w-5 h-5 text-accent-bright" aria-hidden="true" />
          <span className="font-display text-lg md:text-xl font-extrabold text-text tracking-wide">
            Dr. Doom Slayer
          </span>
          <ArcadeBadge tone={webglActive ? 'green' : 'amber'}>
            {webglActive ? '3D CITADEL' : '2D FALLBACK'}
          </ArcadeBadge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="flex flex-wrap items-center gap-1 p-1 bg-white/8 border border-white/15 rounded-full"
            role="radiogroup"
            aria-label="Game mode"
          >
            {modeOptions.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={m.locked}
                  onClick={() => onSelectMode(m.id)}
                  className={`px-3 py-1.5 rounded-full font-mono-num text-[11px] font-bold transition-all duration-150 whitespace-nowrap shrink-0 ${m.locked
                    ? 'text-text/40 cursor-not-allowed opacity-60'
                    : active
                      ? 'bg-danger/80 text-white shadow-[0_0_16px_rgba(217,30,42,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] cursor-pointer'
                      : 'text-text/85 hover:text-accent-bright hover:bg-white/10 cursor-pointer'
                    }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center gap-1 p-1 bg-white/8 border border-white/15 rounded-full"
            role="radiogroup"
            aria-label="Difficulty"
          >
            {difficultyOptions.map((id) => {
              const active = settings.difficulty === id;
              const shortLabel = id === 'easy' ? 'Easy' : id === 'normal' ? 'Normal' : 'Hard';
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectDifficulty(id)}
                  title={DIFFICULTIES[id].description}
                  className={`px-3 py-1.5 rounded-full font-mono-num text-[11px] font-bold transition-all duration-150 whitespace-nowrap ${active
                    ? 'bg-accent/25 text-accent-bright border border-accent/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] cursor-pointer'
                    : 'text-text/80 hover:text-accent-bright hover:bg-white/10 cursor-pointer'
                    }`}
                >
                  {shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-4">
        <div className="text-center mb-2">
          <p className="font-mono-num text-[11px] font-bold text-accent-bright text-halo tracking-wider uppercase">
            {selectedMode === 'endless'
              ? 'Endless Doom Slayer // Scaling Waves'
              : '5-Round Dr. Doom Slayer // Webcam Finger-Gun & Mouse'}
          </p>
        </div>

        <div className="flex flex-col items-center">
          <div className="my-2">
            <LaunchButton label="FACE THE DOOM" onClick={onStart} />
          </div>

          <div className="mt-1 inline-flex items-center gap-2 px-4 py-1.5 liquid-glass-subtle rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />
            <span className="font-mono-num text-[11px] font-bold text-accent-bright">
              Arena Ready // {DIFFICULTIES[settings.difficulty].label}
            </span>
          </div>

          {cameraBlocked && webcamSnap?.errorMessage && (
            <div
              role="alert"
              className="mt-3 max-w-md px-4 py-2.5 rounded-2xl liquid-glass liquid-glass-danger text-danger-on text-xs flex items-center justify-between gap-3"
            >
              <span>{webcamSnap.errorMessage}</span>
              {settings.inputMode !== 'mouse' && (
                <button
                  type="button"
                  onClick={onSwitchToMouse}
                  className="liquid-glass-pill px-3 py-1 rounded-full font-mono-num text-[11px] font-bold text-text shrink-0 cursor-pointer"
                >
                  Use Mouse
                </button>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenCalibration}
              className="liquid-glass-pill inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-accent-bright font-mono-num text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{cameraReady ? 'Recalibrate Cam' : 'Enable Webcam'}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="liquid-glass-pill inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-text font-mono-num text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </div>

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 md:px-6 py-2.5 liquid-glass-subtle rounded-2xl">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
          <KeycapHint keysLabel="POINT / MOUSE" actionLabel="AIM" />
          <KeycapHint keysLabel="THUMB / CLICK" actionLabel="FIRE" tone="crimson" />
          <KeycapHint keysLabel="FIST / R" actionLabel="RECHARGE" tone="green" />
          <KeycapHint keysLabel="PALM / SPACE" actionLabel="SHIELD" tone="green" />
          <KeycapHint keysLabel="ESC" actionLabel="PAUSE" />
        </div>

        <div className="flex items-center gap-4 font-mono-num text-[11px] font-bold">
          {selectedMode === 'endless' ? (
            <>
              <span className="text-text/70">
                ENDLESS WAVE: <span className="text-text">{String(progress.endlessBestWave).padStart(2, '0')}</span>
              </span>
              <span className="text-text/70">
                ENDLESS BEST: <span className="text-text">{progress.endlessBestScore.toLocaleString()}</span>
              </span>
            </>
          ) : (
            <>
              <span className="text-text/70">
                BEST ROUND:{' '}
                <span className="text-text">{String(progress.bestWave).padStart(2, '0')}/05</span>
              </span>
              <span className="text-text/70">
                HIGH SCORE: <span className="text-text">{progress.highScore.toLocaleString()}</span>
              </span>
            </>
          )}
          <span className="text-accent-bright">
            {settings.inputMode === 'webcam' && cameraReady ? 'WEBCAM LIVE' : 'MOUSE & WEBCAM READY'}
          </span>
        </div>
      </footer>
    </div>
  );
}
