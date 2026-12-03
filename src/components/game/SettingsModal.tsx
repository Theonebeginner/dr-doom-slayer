import {
  PEN_COLORS,
  type PenColorId,
  type PersistedProgress,
  type UserSettings,
} from '../../types/settings';
import { PanelModal } from '../ui/PanelModal';
import { SettingsJuiceSection } from './SettingsJuiceSection';
import { SettingsVisionSection } from './SettingsVisionSection';

interface SettingsModalProps {
  settings: UserSettings;
  progress: PersistedProgress;
  onUpdateSettings: (patch: Partial<UserSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  progress,
  onUpdateSettings,
  onClose,
}: SettingsModalProps) {
  const penIds: PenColorId[] = ['blue', 'black', 'red', 'glitter'];

  return (
    <PanelModal
      titleId="settings-title"
      badgeLabel="SYSTEM CONFIG"
      title="CITADEL SETTINGS"
      closeLabel="Done"
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="space-y-5">
        <SettingsJuiceSection settings={settings} onUpdateSettings={onUpdateSettings} />
        <SettingsVisionSection settings={settings} onUpdateSettings={onUpdateSettings} />

        <div>
          <div className="font-mono-num text-[11px] font-bold text-text-muted mb-2">
            Energy Core Aura
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {penIds.map((id) => {
              const spec = PEN_COLORS[id];
              const unlocked = progress.unlockedPens.includes(id);
              const selected = settings.penColor === id;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onUpdateSettings({ penColor: id })}
                  className={`px-3.5 py-2.5 rounded-2xl border text-left flex items-center gap-2.5 transition-all backdrop-blur-sm ${
                    !unlocked
                      ? 'border-white/10 bg-white/5 opacity-50 cursor-not-allowed'
                      : selected
                        ? 'border-accent/65 bg-accent/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] cursor-pointer'
                        : 'border-white/15 bg-white/8 hover:border-accent/55 cursor-pointer'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 border border-white/50"
                    style={{ backgroundColor: spec.primary }}
                  />
                  <div className="min-w-0">
                    <div className="font-display text-sm font-bold text-text truncate">
                      {spec.name}
                    </div>
                    <div className="font-mono-num text-[10px] text-text-muted truncate">
                      {unlocked ? (selected ? 'Equipped' : 'Unlocked') : spec.unlockRequirement}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </PanelModal>
  );
}
