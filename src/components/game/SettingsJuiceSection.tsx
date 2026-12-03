import {
  DIFFICULTIES,
  type AudioPack,
  type DifficultyId,
  type UserSettings,
} from '../../types/settings';

interface SettingsJuiceSectionProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

export function SettingsJuiceSection({
  settings,
  onUpdateSettings,
}: SettingsJuiceSectionProps) {
  const difficultyIds: DifficultyId[] = ['easy', 'normal', 'hard'];

  return (
    <div className="space-y-4">
      <div>
        <div className="font-mono-num text-[11px] font-bold text-text-muted mb-2">
          Difficulty (Boss HP, Speed &amp; Core Capacity)
        </div>
        <div className="grid grid-cols-3 gap-2">
          {difficultyIds.map((id) => {
            const spec = DIFFICULTIES[id];
            const selected = settings.difficulty === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onUpdateSettings({ difficulty: id })}
                className={`px-3 py-2 rounded-full border text-xs font-mono-num font-bold cursor-pointer transition-all ${
                  selected
                    ? 'border-accent/65 bg-accent/22 text-accent-bright shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                    : 'border-white/15 bg-white/8 text-text hover:border-accent/55'
                }`}
              >
                {spec.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-[11px] text-text/70">
          {DIFFICULTIES[settings.difficulty].description}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onUpdateSettings({ hitStopEnabled: !settings.hitStopEnabled })}
          className={`px-3 py-2.5 rounded-full border text-xs font-mono-num font-bold cursor-pointer transition-all ${
            settings.hitStopEnabled
              ? 'border-accent/65 bg-accent/22 text-accent-bright shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
              : 'border-white/15 bg-white/8 text-text/70 hover:border-accent/55'
          }`}
        >
          Hitstop Freeze: {settings.hitStopEnabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => onUpdateSettings({ screenShakeEnabled: !settings.screenShakeEnabled })}
          className={`px-3 py-2.5 rounded-full border text-xs font-mono-num font-bold cursor-pointer transition-all ${
            settings.screenShakeEnabled
              ? 'border-accent/65 bg-accent/22 text-accent-bright shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
              : 'border-white/15 bg-white/8 text-text/70 hover:border-accent/55'
          }`}
        >
          Trauma Shake: {settings.screenShakeEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      {settings.screenShakeEnabled && (
        <div className="p-3.5 bg-white/8 border border-white/15 rounded-2xl">
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="shake-intensity-slider"
              className="font-mono-num text-[11px] font-bold text-text-muted"
            >
              Screenshake Intensity
            </label>
            <span className="font-mono-num text-xs font-bold text-accent">
              {Math.round(settings.screenShakeIntensity * 100)}%
            </span>
          </div>
          <input
            id="shake-intensity-slider"
            type="range"
            min="0.25"
            max="1.5"
            step="0.05"
            value={settings.screenShakeIntensity}
            onChange={(e) =>
              onUpdateSettings({ screenShakeIntensity: parseFloat(e.target.value) })
            }
            className="w-full cursor-pointer"
            style={{ accentColor: 'var(--color-accent)' }}
          />
        </div>
      )}

      <div>
        <div className="font-mono-num text-[11px] font-bold text-text-muted mb-2">
          Audio Profile &amp; Dynamic Music
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'backbencher', label: 'Arcade Foley' },
              { id: 'tactical', label: 'Tactical' },
            ] as Array<{ id: AudioPack; label: string }>
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onUpdateSettings({ audioPack: opt.id })}
              className={`px-3 py-2 rounded-full border text-xs font-mono-num font-bold cursor-pointer transition-all ${
                settings.audioPack === opt.id
                  ? 'border-accent/65 bg-accent/22 text-accent-bright shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'border-white/15 bg-white/8 text-text hover:border-accent/55'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onUpdateSettings({ musicEnabled: !settings.musicEnabled })}
            className={`px-3 py-2 rounded-full border text-xs font-mono-num font-bold cursor-pointer transition-all ${
              settings.musicEnabled
                ? 'border-accent/65 bg-accent/22 text-accent-bright shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                : 'border-white/15 bg-white/8 text-text/70 hover:border-accent/55'
            }`}
          >
            Music: {settings.musicEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
}
