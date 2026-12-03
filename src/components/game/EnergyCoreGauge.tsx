interface EnergyCoreGaugeProps {
  ammo: number;
  maxAmmo: number;
  reloadingAnim: number;
  chargeColor: string;
  shieldEnergy: number;
  shieldOnCooldown: boolean;
  shieldPrimaryColor: string;
  onLeft: boolean;
}

export function EnergyCoreGauge({
  ammo,
  maxAmmo,
  reloadingAnim,
  chargeColor,
  shieldEnergy,
  shieldOnCooldown,
  shieldPrimaryColor,
  onLeft,
}: EnergyCoreGaugeProps) {
  return (
    <div
      className={`fixed bottom-3 md:bottom-auto md:top-1/2 md:-translate-y-1/2 w-20 md:w-24 flex flex-col items-center gap-2 md:gap-3 p-2.5 md:p-3 liquid-glass-subtle rounded-3xl transition-colors duration-200 ${
        onLeft ? 'left-3 md:left-6' : 'right-3 md:right-6'
      }`}
    >
      <div
        className="w-full flex flex-col items-center text-center"
        aria-label={`Power energy ${ammo} of ${maxAmmo}`}
        data-testid="hud-ammo"
      >
        <svg
          viewBox="0 0 48 186"
          className={`w-8 h-24 md:w-10 md:h-36 overflow-visible transition-transform duration-150 ${
            reloadingAnim > 0 ? 'scale-105' : ''
          }`}
        >
          <rect
            x="16"
            y="4"
            width="16"
            height="12"
            rx="6"
            style={{ fill: 'rgba(255,255,255,0.16)', stroke: 'rgba(255,255,255,0.32)' }}
            strokeWidth="1.5"
          />
          <rect
            x="13"
            y="18"
            width="22"
            height="150"
            rx="11"
            style={{
              fill: 'rgba(10, 18, 22, 0.45)',
              stroke: ammo === 0 ? 'var(--color-danger-bright)' : 'rgba(255,255,255,0.32)',
            }}
            strokeWidth="1.8"
          />
          {ammo > 0 && (
            <rect
              x="16"
              y={22 + (1 - ammo / maxAmmo) * 142}
              width="16"
              height={(ammo / maxAmmo) * 142}
              rx="8"
              fill={chargeColor}
            />
          )}
          {Array.from({ length: Math.max(0, maxAmmo - 1) }).map((_, idx) => {
            const step = idx + 1;
            const y = 22 + (step / Math.max(1, maxAmmo)) * 142;
            return (
              <line
                key={step}
                x1="15"
                y1={y}
                x2="33"
                y2={y}
                style={{ stroke: 'rgba(255,255,255,0.22)' }}
                strokeWidth="1.2"
              />
            );
          })}
          <rect
            x="14"
            y="168"
            width="20"
            height="10"
            rx="5"
            style={{ fill: 'rgba(255,255,255,0.16)', stroke: 'rgba(255,255,255,0.32)' }}
            strokeWidth="1.5"
          />
        </svg>

        <span
          className={`mt-1.5 font-mono-num text-xs font-bold leading-tight whitespace-nowrap ${
            ammo === 0 ? 'text-danger-bright' : 'text-accent-bright'
          }`}
        >
          {ammo === 0
            ? 'EMPTY!'
            : `${String(ammo).padStart(2, '0')} / ${String(maxAmmo).padStart(2, '0')}`}
        </span>
        <kbd className="mt-1 px-2 py-0.5 bg-white/10 border border-white/25 rounded-lg font-mono-num text-[10px] font-bold text-text">
          FIST / R
        </kbd>
      </div>

      <div
        className="w-full pt-2 border-t border-white/15 flex flex-col items-center text-center gap-1"
        aria-label="Hero shield charge"
      >
        <div className="w-full h-2.5 rounded-full border border-white/25 overflow-hidden flex bg-white/10">
          <div
            className="h-full rounded-full transition-transform duration-100 origin-left"
            style={{
              width: '100%',
              transform: `scaleX(${shieldEnergy})`,
              backgroundColor: shieldOnCooldown ? 'var(--color-border)' : shieldPrimaryColor,
            }}
          />
        </div>
        <span className="font-mono-num text-[10px] font-bold text-text/80 leading-tight whitespace-nowrap">
          {shieldOnCooldown ? 'Cooling' : 'Shield'}
        </span>
        <kbd className="px-2 py-0.5 bg-white/10 border border-white/25 rounded-lg font-mono-num text-[10px] font-bold text-accent-bright">
          PALM / SPC
        </kbd>
      </div>
    </div>
  );
}
