import { Camera, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../../game/types';
import { PEN_COLORS, type AudioPack, type InputMode } from '../../types/settings';
import type { TrackerStatus } from '../../vision/webcamTracker';
import { EnergyCoreGauge } from './EnergyCoreGauge';
import { HudCenterCluster } from './HudCenterCluster';
import { PowerWheelIndicator } from './PowerWheelIndicator';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  audioPack: AudioPack;
  inputMode: InputMode;
  cameraStatus: TrackerStatus;
  onToggleMute: () => void;
  onToggleAudioPack: () => void;
  onOpenCalibration: () => void;
  onPause: () => void;
  onRestart: () => void;
}

export function GameHud({
  hud,
  muted,
  audioPack,
  inputMode,
  cameraStatus,
  onToggleMute,
  onToggleAudioPack,
  onOpenCalibration,
  onPause,
  onRestart,
}: GameHudProps) {
  const power = hud.activePower;
  const core = PEN_COLORS[hud.penColor];
  const chargeColor = hud.penColor === 'blue' ? power.primaryColor : core.primary;

  const currentRound =
    hud.mode === 'showdown' && hud.showdown ? hud.showdown.round : hud.wave;
  const totalRounds =
    hud.mode === 'showdown' && hud.showdown ? hud.showdown.maxRounds : hud.maxRounds;
  const isDangerState =
    hud.pageHazard === 'chaos_smoke' || hud.hp <= 2 || (hud.mode !== 'endless' && hud.wave === hud.maxRounds);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none p-2.5 md:p-4">
      {hud.pageHazard === 'chaos_smoke' && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 animate-smoke-pulse bg-[radial-gradient(circle_at_center,transparent_52%,rgba(217,30,42,0.22)_100%)]"
        />
      )}

      <header
        className={`flex flex-wrap items-center justify-between gap-4 px-4 md:px-6 py-2.5 liquid-glass-subtle rounded-2xl ${
          isDangerState ? 'liquid-glass-danger' : ''
        }`}
      >
        <div className="flex items-center gap-3.5 shrink-0">
          <div
            className="w-11 h-11 liquid-glass rounded-2xl border-accent/45 flex flex-col items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <span className="font-mono-num text-[9px] font-bold text-text/70 leading-none">
              PWR
            </span>
            <span
              className="font-display text-xl font-extrabold leading-none"
              style={{ color: power.primaryColor }}
            >
              {String(power.round).padStart(2, '0')}
            </span>
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <span
                data-testid="hud-power"
                className="font-display text-base md:text-lg font-extrabold leading-none whitespace-nowrap text-halo"
                style={{ color: power.primaryColor }}
              >
                {power.heroName}
              </span>
              <span className="hidden sm:inline font-mono-num text-[11px] text-text/70 whitespace-nowrap">
                // {power.powerTitle}
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-2.5">
              <div
                className="flex items-center gap-1"
                aria-label={`Vitality ${hud.hp} of ${hud.maxHp}`}
                data-testid="hud-hp"
              >
                {Array.from({ length: hud.maxHp }).map((_, i) => {
                  const filled = i < hud.hp;
                  const cracked = i === hud.hp && hud.hp < hud.maxHp;
                  return (
                    <svg key={i} viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                      <path
                        d="M12 21s-7-4.5-9-9.2C1.6 8.3 3.7 5 7 5c1.9 0 3.6 1 5 2.7C13.4 6 15.1 5 17 5c3.3 0 5.4 3.3 4 6.8C19 16.5 12 21 12 21z"
                        style={{
                          fill: filled
                            ? 'var(--color-accent)'
                            : cracked
                              ? 'var(--color-danger)'
                              : 'rgba(255, 255, 255, 0.14)',
                          stroke: 'rgba(255, 255, 255, 0.35)',
                        }}
                        strokeWidth="1.6"
                        strokeLinejoin="round"
                      />
                    </svg>
                  );
                })}
              </div>
              <span
                className={`font-mono-num text-[11px] font-bold ${
                  hud.hp <= 2 ? 'text-danger-bright' : 'text-text'
                }`}
              >
                HP {hud.hp}/{hud.maxHp}
              </span>
            </div>
            {inputMode === 'webcam' && (
              <div
                className="mt-1.5 flex items-center gap-1"
                aria-label="Hold up one to five fingers to switch powers"
              >
                {[1, 2, 3, 4, 5].map((slot) => (
                  <span
                    key={slot}
                    aria-current={power.round === slot ? 'true' : undefined}
                    aria-label={`Power slot ${slot}${power.round === slot ? ', selected' : ''}`}
                    className={`w-4 h-4 rounded-md border flex items-center justify-center font-mono-num text-[9px] font-bold ${
                      power.round === slot
                        ? 'bg-accent/20 border-accent/70 text-accent-bright'
                        : 'bg-white/5 border-white/15 text-text/55'
                    }`}
                  >
                    {slot}
                  </span>
                ))}
                <span className="ml-1 font-mono-num text-[9px] text-text/55 whitespace-nowrap">
                  HOLD TO SWITCH
                </span>
              </div>
            )}
          </div>
        </div>

        <HudCenterCluster hud={hud} currentRound={currentRound} totalRounds={totalRounds} />

        <div className="flex items-center gap-3 shrink-0 pointer-events-auto">
          <div className="text-right pr-1" aria-live="polite">
            <div className="font-mono-num text-[10px] font-bold text-text/70">
              {hud.combo > 1 ? (
                <span className="text-warning">COMBO x{hud.combo} // SCORE</span>
              ) : (
                'SCORE'
              )}
            </div>
            <div
              data-testid="hud-score"
              className="font-mono-num text-2xl font-bold text-accent-bright leading-none"
            >
              {hud.score.toLocaleString()}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCalibration();
              }}
              aria-label="Camera aim setup"
              title="Camera aiming setup"
              className={`liquid-glass-pill h-9 px-3 inline-flex items-center gap-1.5 rounded-full font-mono-num text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                inputMode === 'webcam' && cameraStatus === 'ready'
                  ? 'border-accent/60 bg-accent/20 text-accent-bright'
                  : cameraStatus === 'denied' || cameraStatus === 'error'
                    ? 'border-danger-bright/60 bg-danger/25 text-danger-on'
                    : cameraStatus === 'initializing'
                      ? 'border-amber/60 bg-amber/20 text-warning-soft'
                      : 'text-accent-bright'
              }`}
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">
                {inputMode === 'webcam' && cameraStatus === 'ready'
                  ? hud.cameraFingerCount
                    ? `Cam · ${hud.cameraFingerCount} fingers`
                    : hud.gestureState !== 'None'
                      ? `Cam · ${hud.gestureState}`
                      : 'Cam Live'
                  : cameraStatus === 'denied'
                    ? 'Cam Denied'
                    : cameraStatus === 'error'
                      ? 'Cam Error'
                      : cameraStatus === 'initializing'
                        ? 'Loading...'
                        : 'Enable Cam'}
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleAudioPack();
              }}
              aria-label={`Switch audio pack (currently ${audioPack})`}
              title={`Audio: ${audioPack === 'backbencher' ? 'Foley' : 'Tactical'}`}
              className="liquid-glass-pill h-9 px-3 rounded-full text-text font-mono-num text-[11px] font-bold hover:text-accent-bright cursor-pointer whitespace-nowrap"
            >
              {audioPack === 'backbencher' ? 'Foley' : 'Tactical'}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title="Mute [M]"
              className="liquid-glass-pill w-9 h-9 rounded-full text-text flex items-center justify-center hover:text-accent-bright cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-danger-bright" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              aria-label="Restart run"
              title="Restart"
              className="liquid-glass-pill w-9 h-9 rounded-full text-text flex items-center justify-center hover:text-accent-bright cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause game"
              title="Pause [P / Esc]"
              className="liquid-glass-pill w-9 h-9 rounded-full text-text flex items-center justify-center hover:text-accent-bright cursor-pointer"
            >
              <Pause className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {hud.state === 'playing' && (
        <PowerWheelIndicator power={power} ammo={hud.ammo} maxAmmo={hud.maxAmmo} />
      )}

      {(hud.roundBanner || hud.quickDrawPrompt || hud.handMissingWarning) && (
        <div className="mt-3 flex flex-col items-center gap-2 px-4">
          {hud.roundBanner && (
            <div
              className="px-6 py-3 liquid-glass rounded-3xl text-center"
              style={{ borderColor: hud.roundBanner.primaryColor }}
            >
              <div className="font-mono-num text-[10px] font-bold text-accent-bright">
                ROUND {String(hud.roundBanner.round).padStart(2, '0')} //{' '}
                {hud.roundBanner.bossName.toUpperCase()}
              </div>
              <div className="font-display text-lg md:text-xl font-extrabold text-text mt-0.5">
                {hud.roundBanner.heroName.toUpperCase()} — {hud.roundBanner.powerTitle.toUpperCase()}
              </div>
              <div className="font-mono-num text-[11px] text-text/75 mt-0.5">
                {hud.roundBanner.subtitle}
              </div>
            </div>
          )}
          {hud.quickDrawPrompt && (
            <div className="px-5 py-2 liquid-glass rounded-full border-warning/60 font-display text-sm md:text-base font-extrabold text-warning">
              CITADEL BELL! DROP HAND OR TAP [Q] FOR 4X QUICK-DRAW CRITICAL
            </div>
          )}
          {hud.handMissingWarning && (
            <div
              role="status"
              aria-live="polite"
              className="px-4 py-1.5 liquid-glass liquid-glass-danger rounded-full font-mono-num text-xs font-bold text-danger-on whitespace-nowrap"
            >
              {hud.handMissingCountdownSec !== null
                ? `HAND OUT OF FRAME — AUTO-PAUSING IN ${hud.handMissingCountdownSec.toFixed(1)}s`
                : 'HAND OUT OF FRAME — BRING INDEX FINGER BACK IN VIEW'}
            </div>
          )}
        </div>
      )}

      <EnergyCoreGauge
        ammo={hud.ammo}
        maxAmmo={hud.maxAmmo}
        reloadingAnim={hud.reloadingAnim}
        chargeColor={chargeColor}
        shieldEnergy={hud.eraserEnergy}
        shieldOnCooldown={hud.eraserOnCooldown}
        shieldPrimaryColor={power.primaryColor}
        onLeft={hud.activeHandSide === 'Left'}
      />
    </div>
  );
}
