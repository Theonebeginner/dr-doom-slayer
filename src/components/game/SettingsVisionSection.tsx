import type { HandPreference, InputMode, UserSettings } from '../../types/settings';

interface SettingsVisionSectionProps {
  settings: UserSettings;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
}

export function SettingsVisionSection({
  settings,
  onUpdateSettings,
}: SettingsVisionSectionProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="font-mono-num text-[11px] font-bold text-text-muted mb-2">
            Control Input
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'webcam', label: 'Webcam' },
                { id: 'mouse', label: 'Mouse' },
              ] as Array<{ id: InputMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ inputMode: opt.id })}
                className={`px-3 py-2 rounded-full border text-xs font-mono-num font-bold cursor-pointer transition-all ${
                  settings.inputMode === opt.id
                    ? 'border-accent/65 bg-accent/22 text-accent-bright shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                    : 'border-white/15 bg-white/8 text-text hover:border-accent/55'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="font-mono-num text-[11px] font-bold text-text/70 mb-2">
            Mirror &amp; Hand Preference
          </div>
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ mirrorWebcam: !settings.mirrorWebcam })}
              className={`px-2 py-2 rounded-full border text-[11px] font-mono-num font-bold cursor-pointer transition-all ${
                settings.mirrorWebcam
                  ? 'border-accent/65 bg-accent/22 text-accent-bright'
                  : 'border-white/15 bg-white/8 text-text/70'
              }`}
              title="Mirror webcam left/right"
            >
              Mirror
            </button>
            {(
              [
                { id: 'auto', label: 'Auto' },
                { id: 'right', label: 'Right' },
                { id: 'left', label: 'Left' },
              ] as Array<{ id: HandPreference; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ handPreference: opt.id })}
                className={`px-2 py-2 rounded-full border text-[11px] font-mono-num font-bold cursor-pointer transition-all ${
                  settings.handPreference === opt.id
                    ? 'border-accent/65 bg-accent/22 text-accent-bright'
                    : 'border-white/15 bg-white/8 text-text hover:border-accent/55'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-3.5 bg-white/8 border border-white/15 rounded-2xl space-y-3">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="sensitivity-slider" className="font-mono-num text-[11px] font-bold text-text-muted">
              Wrist Box Sensitivity
            </label>
            <span className="font-mono-num text-xs font-bold text-accent">
              {settings.sensitivity.toFixed(1)}x
            </span>
          </div>
          <input
            id="sensitivity-slider"
            type="range"
            min="0.5"
            max="1.4"
            step="0.1"
            value={settings.sensitivity}
            onChange={(e) => onUpdateSettings({ sensitivity: parseFloat(e.target.value) })}
            className="w-full cursor-pointer"
            style={{ accentColor: 'var(--color-accent)' }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="mincutoff-slider" className="font-mono-num text-[10px] font-bold text-text-muted">
                Filter Cutoff
              </label>
              <span className="font-mono-num text-[11px] font-bold text-accent">
                {settings.oneEuroMinCutoff.toFixed(1)} Hz
              </span>
            </div>
            <input
              id="mincutoff-slider"
              type="range"
              min="0.5"
              max="4.0"
              step="0.1"
              value={settings.oneEuroMinCutoff}
              onChange={(e) => onUpdateSettings({ oneEuroMinCutoff: parseFloat(e.target.value) })}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--color-accent)' }}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="beta-slider" className="font-mono-num text-[10px] font-bold text-text-muted">
                Speed Beta
              </label>
              <span className="font-mono-num text-[11px] font-bold text-accent">
                {settings.oneEuroBeta.toFixed(1)}
              </span>
            </div>
            <input
              id="beta-slider"
              type="range"
              min="0.5"
              max="6.0"
              step="0.2"
              value={settings.oneEuroBeta}
              onChange={(e) => onUpdateSettings({ oneEuroBeta: parseFloat(e.target.value) })}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--color-accent)' }}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="debounce-slider" className="font-mono-num text-[10px] font-bold text-text-muted">
                Trigger Debounce
              </label>
              <span className="font-mono-num text-[11px] font-bold text-accent">
                {settings.gestureDebounceFrames}f
              </span>
            </div>
            <input
              id="debounce-slider"
              type="range"
              min="1"
              max="4"
              step="1"
              value={settings.gestureDebounceFrames}
              onChange={(e) => onUpdateSettings({ gestureDebounceFrames: parseInt(e.target.value, 10) })}
              className="w-full cursor-pointer"
              style={{ accentColor: 'var(--color-accent)' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
