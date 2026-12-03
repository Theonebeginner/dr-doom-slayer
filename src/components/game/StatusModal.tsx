import { Swords, Trophy } from 'lucide-react';
import type { HudSnapshot } from '../../game/types';
import { ArcadeBadge, StatTile } from '../ui/ArcadePrimitives';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
  onOpenSettings: () => void;
}

export function StatusModal({
  hud,
  onResume,
  onRestart,
  onReturnTitle,
  onOpenSettings,
}: StatusModalProps) {
  if (hud.state === 'paused') {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-md p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <div className="liquid-glass liquid-glass-accent w-full max-w-md rounded-3xl p-7 text-text">
          <div className="mb-3">
            <ArcadeBadge tone="green" dot>
              System Paused // Standby
            </ArcadeBadge>
          </div>
          <h2
            id="pause-title"
            className="font-display text-3xl sm:text-4xl font-extrabold tracking-wider text-text leading-tight mb-2"
          >
            Citadel Paused
          </h2>
          <p className="text-sm text-text/75 mb-5 leading-relaxed">
            {hud.autoPausedReason ?? 'Rest your wrist — Doctor Doom awaits your return.'}
            {hud.autoPausedReason?.startsWith('Hand left camera') && (
              <span className="block mt-1.5 font-semibold text-accent-bright">
                Raise your hand in front of the camera to auto-resume, or click Resume.
              </span>
            )}
          </p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            <StatTile label="SCORE" value={hud.score.toLocaleString()} accent="green" />
            <StatTile
              label={hud.mode === 'endless' ? 'ENDLESS WAVE' : 'ROUND'}
              value={
                hud.mode === 'endless'
                  ? `W${String(hud.wave).padStart(2, '0')}`
                  : `${String(hud.wave).padStart(2, '0')} / ${String(hud.maxRounds).padStart(2, '0')}`
              }
              sublabel={`${hud.difficulty.toUpperCase()} · ${hud.activePower.heroName}`}
            />
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="liquid-glass-pill w-full py-3 rounded-full border-accent/55 bg-accent/20 text-text font-display font-extrabold tracking-[0.12em] text-base hover:text-accent-bright cursor-pointer"
            >
              Resume Battle
            </button>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onRestart}
                className="liquid-glass-pill py-2.5 rounded-full text-text font-mono-num text-xs font-bold hover:text-accent-bright cursor-pointer"
              >
                Restart
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="liquid-glass-pill py-2.5 rounded-full text-text font-mono-num text-xs font-bold hover:text-accent-bright cursor-pointer"
              >
                Settings
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="liquid-glass-pill py-2.5 rounded-full text-text/80 font-mono-num text-xs font-bold hover:text-danger-bright cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (hud.state === 'gameover' && hud.runSummary) {
    const s = hud.runSummary;
    const accuracy = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 0;
    const isVictory = s.victory;

    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-center bg-black/50 backdrop-blur-md p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
      >
        <div
          className={`liquid-glass w-full max-w-xl rounded-3xl p-7 md:p-8 text-center text-text ${
            isVictory ? 'liquid-glass-accent' : 'liquid-glass-danger'
          }`}
        >
          <div className="mb-3 flex justify-center">
            {isVictory ? (
              <ArcadeBadge tone="green">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {s.mode === 'showdown'
                    ? 'Showdown Cleared'
                    : `All ${String(hud.maxRounds).padStart(2, '0')} Rounds Cleared`}
                </span>
              </ArcadeBadge>
            ) : (
              <ArcadeBadge tone="crimson">
                {s.mode === 'endless'
                  ? `FALLEN IN ENDLESS WAVE ${String(s.wave).padStart(2, '0')}`
                  : `DEFEATED IN ROUND ${String(s.wave).padStart(2, '0')}`}
              </ArcadeBadge>
            )}
          </div>

          <h2
            id="gameover-title"
            className={`font-display text-4xl sm:text-5xl font-extrabold tracking-[0.08em] leading-none mb-2 ${
              isVictory ? 'text-text accent-glow' : 'text-danger-bright danger-glow'
            }`}
          >
            {isVictory ? 'Doctor Doom Fallen' : 'Game Over'}
          </h2>
          <p className="text-sm text-text/75 mb-6 max-w-md mx-auto leading-relaxed">
            {s.reason}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 text-left">
            <StatTile
              label={isVictory ? 'Final Score' : 'Score Reached'}
              value={s.score.toLocaleString()}
              sublabel={`BEST ${s.bestScore.toLocaleString()}`}
              accent={isVictory ? 'green' : 'neutral'}
            />
            <StatTile
              label={
                s.mode === 'showdown'
                  ? 'Fastest Draw'
                  : s.mode === 'endless'
                    ? 'Wave Reached'
                    : 'Round Reached'
              }
              value={
                s.mode === 'showdown'
                  ? s.bestReactionMs !== null
                    ? `${s.bestReactionMs} ms`
                    : '—'
                  : s.mode === 'endless'
                    ? `Wave ${String(s.wave).padStart(2, '0')}`
                    : `${String(s.wave).padStart(2, '0')} / ${String(hud.maxRounds).padStart(2, '0')}`
              }
              sublabel={`${s.difficulty.toUpperCase()} · MAX COMBO x${s.maxCombo}`}
              accent={isVictory ? 'neutral' : 'crimson'}
            />
            <StatTile
              label="ACCURACY"
              value={`${accuracy}%`}
              sublabel={`${s.headshots} CRITS · ${s.deflections} DEFLECTS`}
              accent="green"
            />
          </div>

          {s.newlyUnlocked.length > 0 && (
            <div className="mb-6 rounded-2xl border border-accent/45 bg-accent/15 px-4 py-2.5 font-mono-num text-xs font-bold text-accent-bright">
              Unlocked: {s.newlyUnlocked.join(', ')}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className={`liquid-glass-pill inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full font-display font-extrabold tracking-[0.12em] text-base cursor-pointer whitespace-nowrap ${
                isVictory
                  ? 'border-accent/60 bg-accent/20 text-text hover:text-accent-bright'
                  : 'border-danger-bright/60 bg-danger/35 text-white'
              }`}
            >
              <Swords className="w-4 h-4" aria-hidden="true" />
              <span>{isVictory ? 'FACE AGAIN' : 'RETRY BATTLE'}</span>
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="liquid-glass-pill px-6 py-3.5 rounded-full text-text font-mono-num text-xs font-bold tracking-wider hover:text-accent-bright cursor-pointer whitespace-nowrap"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
