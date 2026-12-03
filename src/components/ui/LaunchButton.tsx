import { useEffect, useRef, useState } from 'react';
import {
  LIGHTNING_KEYFRAMES,
  STAGE_H,
  STAGE_W,
  V_BL,
  V_BR,
  V_TL,
  V_TR,
  WING_BL,
  WING_BL_ECHO,
  WING_TR,
  WING_TR_ECHO,
} from './launchButtonKeyframes';
import { renderLightningKeyframe } from './launchButtonRenderer';

interface LaunchButtonProps {
  label?: string;
  onClick: () => void;
  disabled?: boolean;
}

const FRAME_PTS = `${V_TL.x},${V_TL.y} ${V_TR.x},${V_TR.y} ${V_BR.x},${V_BR.y} ${V_BL.x},${V_BL.y}`;

export function LaunchButton({
  label = 'FACE THE DOOM',
  onClick,
  disabled = false,
}: LaunchButtonProps) {
  const audioCtxRef = useRef<AudioContext | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRef = useRef(false);
  const clickingRef = useRef(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [isClicking, setIsClicking] = useState(false);
  const [isLaunching, setIsLaunching] = useState(false);

  useEffect(() => {
    hoveredRef.current = isHovered;
  }, [isHovered]);

  useEffect(() => {
    clickingRef.current = isClicking;
  }, [isClicking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let frameIdx = 0;
    let lastStepMs = 0;

    const drawFrame = () => {
      ctx.clearRect(0, 0, STAGE_W, STAGE_H);
      const kf = LIGHTNING_KEYFRAMES[frameIdx];
      const hoverBoost = hoveredRef.current ? 1.16 : 1.0;
      const clickBoost = clickingRef.current ? 1.32 : hoverBoost;
      renderLightningKeyframe(ctx, kf, clickBoost, hoveredRef.current ? 1.0 : 0.88);
    };

    drawFrame();

    const tick = (now: number) => {
      // Smooth readable electric cadence (non-strobing)
      const stepMs = clickingRef.current ? 55 : hoveredRef.current ? 80 : 120;
      if (now - lastStepMs >= stepMs) {
        lastStepMs = now;
        frameIdx = (frameIdx + 1) % LIGHTNING_KEYFRAMES.length;
        drawFrame();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const playChargeSound = () => {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AC();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.04, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    } catch {
      // Ignore blocked WebAudio
    }
  };

  const handleClick = () => {
    if (disabled || isLaunching) return;
    playChargeSound();
    setIsClicking(true);
    setIsLaunching(true);
    window.setTimeout(() => setIsClicking(false), 420);
    onClick();
  };

  const stageClass = [
    'launch-stage',
    isHovered ? 'is-hovered' : '',
    isPressed ? 'is-pressed' : '',
    isClicking ? 'is-clicking' : '',
    isLaunching ? 'is-launching' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={stageClass}
      onMouseEnter={() => { if (!disabled) setIsHovered(true); }}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsPressed(false);
      }}
      onPointerDown={() => { if (!disabled) setIsPressed(true); }}
      onPointerUp={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
    >
      <div className="launch-backglow" aria-hidden="true" />
      <svg
        className="launch-wings-svg"
        viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
        width={STAGE_W}
        height={STAGE_H}
        aria-hidden="true"
      >
        <polygon className="launch-wing launch-wing--echo" points={WING_TR_ECHO} />
        <polygon className="launch-wing launch-wing--echo" points={WING_BL_ECHO} />
        <polygon className="launch-wing launch-wing--main" points={WING_TR} />
        <polygon className="launch-wing launch-wing--main" points={WING_BL} />
        <polygon className="launch-frame-poly" points={FRAME_PTS} />
      </svg>
      <button
        type="button"
        className="launch-btn"
        data-start="true"
        disabled={disabled}
        onClick={handleClick}
        aria-label={label}
      >
        <span className="launch-bracket launch-bracket--tl" aria-hidden="true" />
        <span className="launch-bracket launch-bracket--tr" aria-hidden="true" />
        <span className="launch-bracket launch-bracket--bl" aria-hidden="true" />
        <span className="launch-bracket launch-bracket--br" aria-hidden="true" />
        <div className="launch-sheen" aria-hidden="true" />
        <div className="launch-click-wave" aria-hidden="true" />
        <span className="launch-label">{label}</span>
      </button>
      <canvas
        ref={canvasRef}
        className="launch-lightning-canvas"
        width={STAGE_W}
        height={STAGE_H}
        aria-hidden="true"
      />
    </div>
  );
}
