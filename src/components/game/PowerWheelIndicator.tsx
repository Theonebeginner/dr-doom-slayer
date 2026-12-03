import { useEffect, useState } from 'react';
import type { PlayerPowerSpec } from '../../game/types';

interface PowerWheelIndicatorProps {
  power: PlayerPowerSpec;
  ammo: number;
  maxAmmo: number;
}

const WHEEL_NAMES = ['THOR', 'IRON MAN', 'CAPTAIN MARVEL', 'THANOS', 'OMNI-GAUNTLET'];

function polarPoint(radius: number, angleDegrees: number): { x: number; y: number } {
  const angle = (angleDegrees * Math.PI) / 180;
  return { x: 150 + Math.cos(angle) * radius, y: 150 + Math.sin(angle) * radius };
}

function sectorPath(slot: number): string {
  const start = -126 + (slot - 1) * 72;
  const end = start + 72;
  const outerStart = polarPoint(136, start);
  const outerEnd = polarPoint(136, end);
  const innerEnd = polarPoint(48, end);
  const innerStart = polarPoint(48, start);
  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A 136 136 0 0 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A 48 48 0 0 0 ${innerStart.x} ${innerStart.y}`,
    'Z',
  ].join(' ');
}

function WeaponGlyph({ slot }: { slot: number }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  if (slot === 1) {
    return <path d="M 2 -16 L -11 2 H -2 L -5 16 L 12 -5 H 3 Z" fill="currentColor" />;
  }
  if (slot === 2) {
    return <g {...common}><circle r="7" /><path d="M 0 -17 V -11 M 0 11 V 17 M -17 0 H -11 M 11 0 H 17 M -12 -12 L -8 -8 M 12 12 L 8 8 M 12 -12 L 8 -8 M -12 12 L -8 8" /></g>;
  }
  if (slot === 3) {
    return <g {...common}><circle r="7" /><path d="M 0 -18 V -12 M 0 12 V 18 M -18 0 H -12 M 12 0 H 18 M -13 -13 L -9 -9 M 13 13 L 9 9 M 13 -13 L 9 -9 M -13 13 L -9 9" /></g>;
  }
  if (slot === 4) {
    return <g {...common}><path d="M 0 -17 L 15 -8 V 9 L 0 18 L -15 9 V -8 Z" /><circle cx="0" cy="0" r="4" /><circle cx="-9" cy="-5" r="1.5" fill="currentColor" /><circle cx="9" cy="-5" r="1.5" fill="currentColor" /><circle cx="0" cy="10" r="1.5" fill="currentColor" /></g>;
  }
  return <path {...common} d="M 0 0 C -18 -18 -22 12 -10 12 C -5 12 -2 5 0 0 C 5 -12 12 -16 17 -10 C 24 -1 14 14 7 10 C 4 8 2 4 0 0 C -5 -11 -13 -16 -18 -10 C -24 -2 -15 14 -8 11" />;
}

export function PowerWheelIndicator({ power, ammo, maxAmmo }: PowerWheelIndicatorProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 1800);
    return () => window.clearTimeout(timer);
  }, [power.round]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Active weapon: ${WHEEL_NAMES[power.round - 1]}, slot ${power.round}`}
      className={`fixed left-1/2 top-1/2 z-30 w-[min(82vw,360px)] -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${
        visible ? 'scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
      }`}
      style={{ filter: 'drop-shadow(0 16px 40px rgba(0,0,0,0.55))' }}
    >
      <svg viewBox="0 0 300 300" className="block w-full overflow-visible">
        <defs>
          <radialGradient id="power-wheel-center" cx="50%" cy="45%" r="70%">
            <stop offset="0%" stopColor="#1b2425" stopOpacity="0.98" />
            <stop offset="100%" stopColor="#080d10" stopOpacity="0.96" />
          </radialGradient>
          <filter id="power-wheel-glow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {WHEEL_NAMES.map((name, index) => {
          const slot = index + 1;
          const selected = power.round === slot;
          const color = selected ? power.primaryColor : '#d8e0e2';
          const centerAngle = -90 + index * 72;
          const glyph = polarPoint(87, centerAngle);
          const number = polarPoint(116, centerAngle);
          return (
            <g key={slot}>
              <path
                d={sectorPath(slot)}
                fill={selected ? power.primaryColor : '#20292c'}
                fillOpacity={selected ? 0.46 : 0.64}
                stroke={selected ? power.primaryColor : 'rgba(231,241,243,0.6)'}
                strokeWidth={selected ? 2.8 : 1.6}
                filter={selected ? 'url(#power-wheel-glow)' : undefined}
              />
              <g transform={`translate(${glyph.x} ${glyph.y})`} style={{ color }}>
                <WeaponGlyph slot={slot} />
              </g>
              <text
                x={number.x}
                y={number.y + 4}
                textAnchor="middle"
                fill={color}
                fontSize="11"
                fontFamily="ui-monospace, monospace"
                fontWeight="800"
              >
                {slot}
              </text>
            </g>
          );
        })}

        <circle cx="150" cy="150" r="49" fill="url(#power-wheel-center)" stroke="rgba(245,250,250,0.72)" strokeWidth="2" />
        <text x="150" y="126" textAnchor="middle" fill="#a8b4b7" fontSize="8" letterSpacing="1.4" fontFamily="ui-monospace, monospace" fontWeight="700">
          ACTIVE POWER {power.round}
        </text>
        <text x="150" y="147" textAnchor="middle" fill="#f4f7f8" fontSize={power.round === 3 ? '10' : '12'} fontFamily="system-ui, sans-serif" fontWeight="800">
          {WHEEL_NAMES[power.round - 1]}
        </text>
        <text x="150" y="164" textAnchor="middle" fill={power.primaryColor} fontSize="8" fontFamily="ui-monospace, monospace" fontWeight="700">
          {power.shotName.toUpperCase()}
        </text>
        <path d="M 116 174 H 184" stroke="rgba(245,250,250,0.28)" strokeWidth="1" />
        <text x="150" y="188" textAnchor="middle" fill="#e4ebed" fontSize="9" fontFamily="ui-monospace, monospace" fontWeight="700">
          {String(ammo).padStart(2, '0')} / {String(maxAmmo).padStart(2, '0')} AMMO
        </text>
      </svg>
    </div>
  );
}
