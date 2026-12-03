import { Camera } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { TrackerStatus } from '../../vision/webcamTracker';
import type { HandGestureOutput, Landmark3D } from '../../vision/gestureEngine';

const HAND_BONES: ReadonlyArray<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

interface CalibrationMirrorBoxProps {
  status: TrackerStatus;
  primary: HandGestureOutput | null;
  videoStream: MediaStream | null;
  mirrorWebcam: boolean;
  bullseyeHit: boolean;
  starting: boolean;
  onEnable: () => void;
}

export function CalibrationMirrorBox({
  status,
  primary,
  videoStream,
  mirrorWebcam,
  bullseyeHit,
  starting,
  onEnable,
}: CalibrationMirrorBoxProps) {
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = previewVideoRef.current;
    if (!el || !videoStream) return;
    el.srcObject = videoStream;
    void el.play().catch(() => {});
    return () => {
      el.srcObject = null;
    };
  }, [videoStream]);

  return (
    <div className="relative rounded-3xl border border-dashed border-accent/55 bg-white/5 backdrop-blur-sm min-h-[250px] flex flex-col items-center justify-center overflow-hidden p-4">
      {videoStream && (
        <video
          ref={previewVideoRef}
          autoPlay
          playsInline
          muted
          className={`pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 grayscale ${
            mirrorWebcam ? '-scale-x-100' : ''
          }`}
        />
      )}

      {status === 'ready' && primary?.shadowLandmarks && primary.shadowLandmarks.length >= 21 && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
        >
          <polygon
            points={[0, 1, 2, 3, 4, 8, 12, 16, 20, 17]
              .map((idx) => {
                const pt = primary.shadowLandmarks![idx];
                return `${pt.x * 100},${pt.y * 100}`;
              })
              .join(' ')}
            style={{ fill: 'var(--color-accent)', stroke: 'var(--color-accent)' }}
            fillOpacity="0.14"
            strokeOpacity="0.55"
            strokeWidth="0.9"
            strokeDasharray="2 1.5"
          />
          {HAND_BONES.map(([a, b], idx) => {
            const pa = primary.shadowLandmarks![a];
            const pb = primary.shadowLandmarks![b];
            if (!pa || !pb) return null;
            return (
              <line
                key={idx}
                x1={pa.x * 100}
                y1={pa.y * 100}
                x2={pb.x * 100}
                y2={pb.y * 100}
                style={{ stroke: 'var(--color-accent)' }}
                strokeOpacity="0.72"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            );
          })}
          {primary.shadowLandmarks.map((pt: Landmark3D, idx: number) => (
            <circle
              key={idx}
              cx={pt.x * 100}
              cy={pt.y * 100}
              r={idx === 8 || idx === 4 ? 1.8 : 0.9}
              style={{
                fill: idx === 4 ? 'var(--color-danger)' : 'var(--color-accent-bright)',
              }}
              fillOpacity={idx === 8 || idx === 4 ? 0.95 : 0.65}
            />
          ))}
        </svg>
      )}

      <svg viewBox="0 0 180 156" className="relative z-10 w-36 h-32">
        <polygon
          points="90,12 154,46 154,110 90,144 26,110 26,46"
          style={{ fill: 'var(--color-surface-hover)', stroke: 'var(--color-accent)' }}
          fillOpacity="0.72"
          strokeOpacity="0.8"
          strokeWidth="2.5"
        />
        <circle
          cx="90"
          cy="78"
          r="40"
          fill="none"
          style={{ stroke: 'var(--color-accent)' }}
          strokeWidth="2"
          strokeDasharray="6 4"
        />
        <circle
          cx="90"
          cy="78"
          r="19"
          style={{
            fill: bullseyeHit ? 'var(--color-accent)' : 'var(--color-danger-deep)',
            stroke: bullseyeHit ? 'var(--color-accent-bright)' : 'var(--color-danger-bright)',
          }}
          fillOpacity="0.45"
          strokeWidth="2.5"
        />
        <circle
          cx="90"
          cy="78"
          r="6"
          style={{
            fill: bullseyeHit ? 'var(--color-accent-bright)' : 'var(--color-danger)',
          }}
        />
      </svg>
      <p className="relative z-10 mt-1 font-display text-lg font-extrabold text-accent text-center leading-tight">
        {bullseyeHit ? 'Blast! Entering citadel...' : 'Drop thumb to fire!'}
      </p>

      {status === 'ready' && primary && primary.detected && (
        <div
          className="pointer-events-none absolute z-20 w-7 h-7 -ml-3.5 -mt-3.5 rounded-full border-2 border-accent bg-accent/20 flex items-center justify-center"
          style={{
            left: `${primary.aimX * 100}%`,
            top: `${primary.aimY * 100}%`,
          }}
        >
        </div>
      )}

      {status !== 'ready' && (
        <div className="relative z-10 mt-3">
          <button
            type="button"
            disabled={starting}
            onClick={onEnable}
            className="liquid-glass-pill inline-flex items-center gap-2 px-5 py-2.5 rounded-full border-accent/60 bg-accent/20 text-text font-mono-num text-xs font-bold hover:text-accent-bright cursor-pointer disabled:opacity-60"
          >
            <Camera className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
            <span>{starting ? 'Starting Vision...' : 'Allow Webcam Locally'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
