import type { ReactNode } from 'react';

export type ArcadeBadgeTone = 'green' | 'crimson' | 'amber' | 'neutral';

const BADGE_TONE_CLASSES: Record<ArcadeBadgeTone, string> = {
  green: 'bg-accent/15 border-accent/45 text-accent-bright',
  crimson: 'bg-danger/20 border-danger-bright/45 text-danger-on',
  amber: 'bg-amber/15 border-amber/45 text-warning-soft',
  neutral: 'bg-white/10 border-white/25 text-text',
};

interface ArcadeBadgeProps {
  tone?: ArcadeBadgeTone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

export function ArcadeBadge({
  tone = 'green',
  dot = false,
  children,
  className = '',
}: ArcadeBadgeProps) {
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 border rounded-full backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] font-mono-num text-[11px] font-bold whitespace-nowrap ${BADGE_TONE_CLASSES[tone]} ${className}`}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={`w-1.5 h-1.5 rounded-full ${
            tone === 'crimson'
              ? 'bg-danger-bright'
              : tone === 'amber'
                ? 'bg-warning'
                : 'bg-accent'
          }`}
        />
      )}
      {children}
    </span>
  );
}

interface KeycapHintProps {
  keysLabel: string;
  actionLabel: string;
  tone?: 'green' | 'crimson' | 'neutral';
}

const KEYCAP_COLOR: Record<'green' | 'crimson' | 'neutral', string> = {
  green: 'text-accent-bright border-accent/40',
  crimson: 'text-danger-bright border-danger/45',
  neutral: 'text-text border-white/25',
};

export function KeycapHint({ keysLabel, actionLabel, tone = 'neutral' }: KeycapHintProps) {
  return (
    <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <kbd
        className={`px-2 py-0.5 bg-white/10 backdrop-blur-sm border rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] font-mono-num text-[11px] font-bold leading-none ${KEYCAP_COLOR[tone]}`}
      >
        {keysLabel}
      </kbd>
      <span className="font-mono-num text-[11px] font-bold text-text/75">
        {actionLabel}
      </span>
    </div>
  );
}

interface StatTileProps {
  label: string;
  value: string;
  sublabel?: string;
  accent?: 'green' | 'crimson' | 'neutral';
}

const STAT_VALUE_COLOR: Record<'green' | 'crimson' | 'neutral', string> = {
  green: 'text-accent-bright',
  crimson: 'text-danger-bright',
  neutral: 'text-text',
};

export function StatTile({ label, value, sublabel, accent = 'neutral' }: StatTileProps) {
  return (
    <div className="p-3.5 liquid-glass-subtle rounded-2xl">
      <div className="font-mono-num text-[11px] font-bold text-text/70 mb-1">
        {label}
      </div>
      <div className={`font-mono-num text-2xl font-bold leading-tight ${STAT_VALUE_COLOR[accent]}`}>
        {value}
      </div>
      {sublabel && (
        <div className="font-mono-num text-[11px] text-text/70 mt-0.5 truncate">{sublabel}</div>
      )}
    </div>
  );
}
