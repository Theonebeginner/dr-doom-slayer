import type { HudSnapshot } from '../../game/types';
import { ArcadeBadge } from '../ui/ArcadePrimitives';

interface HudCenterClusterProps {
  hud: HudSnapshot;
  currentRound: number;
  totalRounds: number;
}

export function HudCenterCluster({
  hud,
  currentRound,
  totalRounds,
}: HudCenterClusterProps) {
  const isEndless = hud.mode === 'endless';
  const stageSlot = ((Math.max(1, currentRound) - 1) % 5) + 1;
  const diffLabel = hud.difficulty.toUpperCase();

  return (
    <div className="flex-1 max-w-lg flex flex-col items-center justify-center min-w-[240px] gap-1.5">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <ArcadeBadge tone={hud.pageHazard === 'chaos_smoke' ? 'crimson' : 'green'}>
          <span data-testid="hud-wave">
            {hud.mode === 'showdown' && hud.showdown
              ? `DUEL ${String(hud.showdown.round).padStart(2, '0')} / ${String(hud.showdown.maxRounds).padStart(2, '0')}`
              : isEndless
                ? `ENDLESS · WAVE ${String(currentRound).padStart(2, '0')}`
                : `ROUND ${String(currentRound).padStart(2, '0')} / ${String(totalRounds).padStart(2, '0')}`}
          </span>
        </ArcadeBadge>

        <ArcadeBadge tone={hud.difficulty === 'hard' ? 'crimson' : 'amber'}>
          {diffLabel}
        </ArcadeBadge>

        <div className="hidden sm:flex items-center gap-1" aria-label="Round progression">
          {Array.from({ length: 5 }).map((_, idx) => {
            const stepNum = idx + 1;
            const colorClass =
              stepNum < stageSlot
                ? 'bg-accent'
                : stepNum === stageSlot
                  ? 'bg-danger'
                  : 'bg-white/20';
            return <span key={stepNum} className={`w-6 h-1.5 rounded-full ${colorClass}`} />;
          })}
        </div>

        {hud.pageHazard === 'chaos_smoke' && (
          <ArcadeBadge tone="crimson" dot>
            Chaos Smoke
          </ArcadeBadge>
        )}
      </div>

      {hud.bossHpRatio !== null && hud.bossName && hud.mode !== 'showdown' && (
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-2 min-w-0">
              <span
                data-testid="hud-boss-name"
                className="font-display text-xs md:text-sm font-extrabold text-danger-bright truncate"
              >
                {hud.bossName}
              </span>
              <span className="text-[11px] font-medium text-text/70 truncate">
                {hud.bossAbilityLabel}
              </span>
            </div>
            <span className="font-mono-num text-[11px] font-bold text-danger-bright shrink-0">
              {Math.round(hud.bossHpRatio * 100)}%
            </span>
          </div>
          <div className="h-2.5 w-full bg-white/10 border border-white/25 rounded-full overflow-hidden shadow-[inset_0_1px_2px_rgba(0,0,0,0.4)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-danger to-danger-bright transition-transform duration-100 origin-left shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
              style={{ transform: `scaleX(${hud.bossHpRatio})` }}
            />
          </div>
        </div>
      )}

      {hud.mode === 'showdown' && hud.showdown && (
        <div className="text-center">
          <div className="font-mono-num text-[11px] font-bold text-accent-bright">
            YOU {hud.showdown.playerWins} — {hud.showdown.enemyWins} CITADEL RIVALS
          </div>
          <div
            data-testid="showdown-banner"
            className={`font-display text-xl font-extrabold leading-tight text-halo ${
              hud.showdown.phase === 'draw' ? 'text-warning' : 'text-accent-bright'
            }`}
          >
            {hud.showdown.foulWarning ?? hud.showdown.lastRoundMessage}
          </div>
          {hud.showdown.phase === 'draw' && (
            <div className="font-mono-num text-sm font-bold text-warning">
              {Math.round(hud.showdown.drawElapsedMs)} ms
            </div>
          )}
        </div>
      )}
    </div>
  );
}
