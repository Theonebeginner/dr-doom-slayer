import { useCallback, useEffect, useRef, useState } from 'react';
import { RoughCopyEngine } from '../game/engine';
import { MAX_ROUNDS, PLAYER_POWERS } from '../game/rules';
import type { HudSnapshot } from '../game/types';
import {
  DIFFICULTIES,
  loadStoredData,
  saveStoredData,
  type GameMode,
  type PersistedProgress,
  type UserSettings,
} from '../types/settings';
import type { WebcamSnapshot } from '../vision/webcamTracker';

const INITIAL_HUD: HudSnapshot = {
  state: 'title',
  mode: 'backbench',
  difficulty: 'normal',
  webglActive: true,
  score: 0,
  bestScore: 0,
  combo: 1,
  maxCombo: 1,
  wave: 1,
  maxRounds: MAX_ROUNDS,
  hp: 5,
  maxHp: 5,
  ammo: DIFFICULTIES.normal.ammoMax,
  maxAmmo: DIFFICULTIES.normal.ammoMax,
  reloadingAnim: 0,
  eraserActive: false,
  eraserEnergy: 1,
  eraserOnCooldown: false,
  slowMoActive: false,
  bossHpRatio: null,
  bossName: null,
  bossAbilityLabel: null,
  activePower: PLAYER_POWERS[1],
  quickDrawPrompt: false,
  handMissingWarning: false,
  handMissingCountdownSec: null,
  gestureState: 'None',
  autoPausedReason: null,
  activeHandSide: 'Right',
  pageHazard: 'none',
  penColor: 'blue',
  showdown: null,
  runSummary: null,
  roundBanner: null,
};

export function useGameEngine(calibrationOpen: boolean, modalOpen = calibrationOpen) {
  const initialStored = useRef(loadStoredData());
  const [settings, setSettings] = useState<UserSettings>(initialStored.current.settings);
  const [progress, setProgress] = useState<PersistedProgress>(initialStored.current.progress);
  const [selectedMode, setSelectedMode] = useState<GameMode>('backbench');
  const [selectedRound, setSelectedRound] = useState<number>(1);
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    difficulty: initialStored.current.settings.difficulty,
    bestScore: initialStored.current.progress.highScore,
    penColor: initialStored.current.settings.penColor,
  });
  const [webcamSnap, setWebcamSnap] = useState<WebcamSnapshot | null>(null);

  const webglMountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RoughCopyEngine | null>(null);
  const settingsRef = useRef(settings);
  const progressRef = useRef(progress);
  const calibrationOpenRef = useRef(calibrationOpen);

  settingsRef.current = settings;
  progressRef.current = progress;
  calibrationOpenRef.current = calibrationOpen;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let lastWebcamPushMs = 0;
    const engine = new RoughCopyEngine(
      canvas,
      settingsRef.current,
      progressRef.current,
      {
        onHudChange: (snapshot) => setHud(snapshot),
        onProgressUpdate: (nextProgress) => {
          setProgress(nextProgress);
          saveStoredData({ settings: settingsRef.current, progress: nextProgress });
        },
        onWebcamUpdate: (snap) => {
          const now = performance.now();
          const minIntervalMs = calibrationOpenRef.current ? 55 : 220;
          if (now - lastWebcamPushMs >= minIntervalMs || snap.primaryHand?.justFired) {
            lastWebcamPushMs = now;
            setWebcamSnap(snap);
          }
        },
      },
      webglMountRef.current
    );

    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const modeParam = params.get('mode');
      const roundParam = Number(params.get('round') ?? '1');
      const startRound = Number.isFinite(roundParam) ? Math.max(1, Math.round(roundParam)) : 1;
      const startMode: GameMode =
        modeParam === 'showdown'
          ? 'showdown'
          : modeParam === 'dual'
            ? 'dual'
            : modeParam === 'endless'
              ? 'endless'
              : 'backbench';
      setSelectedMode(startMode);
      setSelectedRound(startRound);
      engine.startRun(startMode, startRound);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setModalOpen(modalOpen);
  }, [modalOpen]);

  const requestCamera = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return false;
    setWebcamSnap({
      status: 'initializing',
      errorMessage: null,
      brightness: 0.5,
      confidence: 0,
      primaryHand: null,
      secondaryHand: null,
      activeHandsCount: 0,
    });
    const ok = await engine.enableWebcam(selectedMode === 'dual');
    if (ok) {
      setSettings((prev) => {
        const next: UserSettings = { ...prev, inputMode: 'webcam' };
        saveStoredData({ settings: next, progress: progressRef.current });
        engine.updateSettings(next);
        return next;
      });
    }
    setWebcamSnap(engine.getWebcamSnapshot());
    return ok;
  }, [selectedMode]);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        saveStoredData({ settings: next, progress: progressRef.current });
        engineRef.current?.updateSettings(next);
        return next;
      });
      if (patch.inputMode === 'webcam') {
        const status = engineRef.current?.getWebcamStatus();
        if (status !== 'ready' && status !== 'initializing') {
          void requestCamera();
        }
      }
    },
    [requestCamera]
  );

  const startRun = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.playLaunchSfx();
    engine.startRun(selectedMode, selectedRound);
  }, [selectedMode, selectedRound]);

  return {
    webglMountRef,
    canvasRef,
    hud,
    settings,
    settingsRef,
    progress,
    selectedMode,
    setSelectedMode,
    webcamSnap,
    videoStream: engineRef.current?.getWebcamStream() ?? null,
    updateSettings,
    requestCamera,
    startRun,
    pauseRun: (reason?: string) => engineRef.current?.pauseRun(reason),
    resumeRun: () => engineRef.current?.resumeRun(),
    restartRun: () => engineRef.current?.restartRun(),
    returnToTitle: () => engineRef.current?.returnToTitle(),
  };
}
