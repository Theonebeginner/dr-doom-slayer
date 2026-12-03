import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { ArcadeBadge } from './ArcadePrimitives';

interface PanelModalProps {
  titleId: string;
  badgeLabel: string;
  badgeDot?: boolean;
  title: string;
  subtitle?: string;
  closeLabel?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}

export function PanelModal({
  titleId,
  badgeLabel,
  badgeDot = false,
  title,
  subtitle,
  closeLabel = 'Close',
  maxWidthClass = 'max-w-xl',
  onClose,
  children,
}: PanelModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        className={`liquid-glass liquid-glass-accent relative w-full ${maxWidthClass} rounded-3xl p-6 md:p-7 text-text max-h-[92vh] overflow-y-auto`}
      >
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-white/15">
          <div>
            <div className="mb-1.5">
              <ArcadeBadge tone="green" dot={badgeDot}>
                {badgeLabel}
              </ArcadeBadge>
            </div>
            <h2
              id={titleId}
              className="font-display text-2xl sm:text-3xl font-extrabold tracking-wider text-text leading-tight"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs font-mono-num text-accent-bright mt-1">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="liquid-glass-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-mono-num text-xs font-bold text-text hover:text-accent-bright cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{closeLabel}</span>
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
