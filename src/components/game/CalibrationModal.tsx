import { useEffect, useRef, useState } from 'react';
import { THUMB_FIRE_THRESHOLD } from '../../vision/gestureEngine';
import type { WebcamSnapshot } from '../../vision/webcamTracker';
import { PanelModal } from '../ui/PanelModal';
import { CalibrationMirrorBox } from './CalibrationMirrorBox';

interface CalibrationModalProps {
  webcamSnap: WebcamSnapshot | null;
  videoStream: MediaStream | null;
  mirrorWebcam: boolean;
  onRequestCamera: () => Promise<boolean>;
  onSwitchToMouse: () => void;
  onShotStart: () => void;
  onClose: () => void;
}

export function CalibrationModal({
  webcamSnap,
  videoStream,
  mirrorWebcam,
  onRequestCamera,
  onSwitchToMouse,
  onShotStart,
  onClose,
}: CalibrationModalProps) {
  const [starting, setStarting] = useState(false);
  const [bullseyeHit, setBullseyeHit] = useState(false);
  const onShotStartRef = useRef(onShotStart);
  onShotStartRef.current = onShotStart;

  const status = webcamSnap?.status ?? 'idle';
  const primary = webcamSnap?.primaryHand ?? null;
  const confidence = webcamSnap?.confidence ?? 0;
  const brightness = webcamSnap?.brightness ?? 0.5;
  const lowConfidence = status === 'ready' && (confidence < 0.7 || brightness < 0.24);

  useEffect(() => {
    if (status !== 'ready' || !primary || bullseyeHit) return;
    if (primary.justFired) {
      const distFromCenter = Math.hypot(primary.aimX - 0.5, primary.aimY - 0.5);
      if (distFromCenter < 0.42) {
        setBullseyeHit(true);
      }
    }
  }, [status, primary, bullseyeHit]);

  useEffect(() => {
    if (!bullseyeHit) return;
    const timer = window.setTimeout(() => onShotStartRef.current(), 380);
    return () => window.clearTimeout(timer);
  }, [bullseyeHit]);

  const handleEnable = async () => {
    setStarting(true);
    await onRequestCamera();
    setStarting(false);
  };

  return (
    <PanelModal
      titleId="calibration-title"
      badgeLabel="LOCAL VISION // ZERO UPLOADS"
      badgeDot
      title="5-SECOND MIRROR BOX SETUP"
      subtitle="Camera stays strictly inside your browser. Zero uploads, zero recording."
      maxWidthClass="max-w-2xl"
      onClose={onClose}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
        <div className="flex flex-col justify-between space-y-4">
          <div className="space-y-3 text-sm text-text/90 leading-relaxed">
            <p>
              <strong className="text-accent">1. Rest your elbow on your desk</strong> or
              armrest. A tight central{' '}
              <span className="font-mono-num font-bold text-accent">40% × 40%</span> box maps to
              the whole arena so small wrist pivots aim precisely.
            </p>
            <p>
              <strong className="text-accent">2. Point your index finger</strong> (curl ring &amp;
              pinky). Drop your thumb like a hammer to fire. Close a fist &amp; shake (or hold
              0.5s) to recharge.
            </p>
            <p>
              <strong className="text-accent">3. Shoot the target</strong> on the right with a
              thumb-drop to deploy!
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/8 p-3.5 font-mono-num text-[11px] space-y-2">
            <div className="flex items-center justify-between gap-4">
              <span className="text-text-muted">Camera Status</span>
              <span className="font-bold text-text text-right">
                {status === 'ready'
                  ? primary?.detected
                    ? 'Ready · Hand Tracked'
                    : 'Ready · Show Hand'
                  : status}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-text-muted">Hand Confidence</span>
              <span className="font-bold text-accent text-right">
                {Math.round(confidence * 100)}%
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-text-muted">Room Brightness</span>
              <span className="font-bold text-text text-right">
                {Math.round(brightness * 100)}%
              </span>
            </div>
            {status === 'ready' && primary?.detected && (
              <>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-text-muted">Gesture State</span>
                  <span className="font-bold text-accent text-right">
                    {primary.gestureState}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-text-muted">Thumb Trigger (&lt; 0.50)</span>
                  <span className="text-text-muted">Thumb Trigger (&lt; {THUMB_FIRE_THRESHOLD.toFixed(2)})</span>
                  <span
                    className={`font-bold text-right ${
                      primary.thumbRatio < THUMB_FIRE_THRESHOLD ? 'text-danger' : 'text-accent'
                    }`}
                  >
                    {primary.thumbRatio.toFixed(2)} {primary.triggerArmed ? 'ARMED' : 'FIRED'}
                  </span>
                </div>
              </>
            )}
            {lowConfidence && (
              <p className="text-warning-soft font-semibold pt-1 normal-case font-sans">
                Room&apos;s a bit dark or backlit—turn toward your screen or tilt the lid.
              </p>
            )}
            {webcamSnap?.errorMessage && (
              <div
                role="alert"
                className="p-2.5 rounded-2xl border border-danger-bright/50 bg-danger/25 text-danger-on font-semibold normal-case font-sans"
              >
                {webcamSnap.errorMessage}
              </div>
            )}
          </div>
        </div>

        <CalibrationMirrorBox
          status={status}
          primary={primary}
          videoStream={videoStream}
          mirrorWebcam={mirrorWebcam}
          bullseyeHit={bullseyeHit}
          starting={starting}
          onEnable={handleEnable}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
        <button
          type="button"
          onClick={onSwitchToMouse}
          className="font-mono-num text-xs font-bold text-text/70 hover:text-accent-bright underline underline-offset-4 cursor-pointer"
        >
          Use Mouse Fallback Instead
        </button>

        {status === 'ready' && (
          <button
            type="button"
            onClick={onShotStart}
            className="liquid-glass-pill px-6 py-2.5 rounded-full border-accent/60 bg-accent/20 text-text font-display text-sm font-extrabold hover:text-accent-bright cursor-pointer"
          >
            FACE THE DOOM
          </button>
        )}
      </div>
    </PanelModal>
  );
}
