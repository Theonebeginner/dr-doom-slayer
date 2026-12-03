import { useCallback, useEffect, useState } from 'react';
import { CalibrationModal } from './components/game/CalibrationModal';
import { GameHud } from './components/game/GameHud';
import { SettingsModal } from './components/game/SettingsModal';
import { StatusModal } from './components/game/StatusModal';
import { TitleScreen } from './components/game/TitleScreen';
import { ArenaShell } from './components/layout/ArenaShell';
import { useGameEngine } from './hooks/useGameEngine';

export default function App() {
  const [showCalibration, setShowCalibration] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [launchFlashTick, setLaunchFlashTick] = useState(0);

  const {
    webglMountRef,
    canvasRef,
    hud,
    settings,
    settingsRef,
    progress,
    selectedMode,
    setSelectedMode,
    webcamSnap,
    videoStream,
    updateSettings,
    requestCamera,
    startRun,
    pauseRun,
    resumeRun,
    restartRun,
    returnToTitle,
  } = useGameEngine(showCalibration, showCalibration || showSettings);

  const handleStart = useCallback(() => {
    setShowCalibration(false);
    setShowSettings(false);
    setLaunchFlashTick((n) => n + 1);
    startRun();
  }, [startRun]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyM' && !showSettings && !showCalibration) {
        e.preventDefault();
        updateSettings({ muted: !settingsRef.current.muted });
        return;
      }
      if (
        hud.state === 'title' &&
        !showCalibration &&
        !showSettings &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        handleStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.state, showCalibration, showSettings, handleStart, updateSettings, settingsRef]);

  const cameraStatus = webcamSnap?.status ?? 'idle';

  return (
    <ArenaShell
      webglMountRef={webglMountRef}
      canvasRef={canvasRef}
      isPlaying={hud.state === 'playing'}
      launchFlashTick={launchFlashTick}
    >
      {hud.state === 'title' && (
        <TitleScreen
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          onSelectDifficulty={(difficulty) => updateSettings({ difficulty })}
          onStart={handleStart}
          onOpenCalibration={() => setShowCalibration(true)}
          onOpenSettings={() => setShowSettings(true)}
          onSwitchToMouse={() => updateSettings({ inputMode: 'mouse' })}
          progress={progress}
          settings={settings}
          webcamSnap={webcamSnap}
          webglActive={hud.webglActive}
        />
      )}

      {hud.state === 'playing' && (
        <GameHud
          hud={hud}
          muted={settings.muted}
          audioPack={settings.audioPack}
          inputMode={settings.inputMode}
          cameraStatus={cameraStatus}
          onToggleMute={() => updateSettings({ muted: !settings.muted })}
          onToggleAudioPack={() =>
            updateSettings({
              audioPack: settings.audioPack === 'backbencher' ? 'tactical' : 'backbencher',
            })
          }
          onOpenCalibration={() => {
            pauseRun('Calibrating webcam finger-gun');
            setShowCalibration(true);
          }}
          onPause={() => pauseRun()}
          onRestart={restartRun}
        />
      )}

      {(hud.state === 'paused' || hud.state === 'gameover') && !showCalibration && (
        <StatusModal
          hud={hud}
          onResume={resumeRun}
          onRestart={restartRun}
          onReturnTitle={returnToTitle}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {showCalibration && (
        <CalibrationModal
          webcamSnap={webcamSnap}
          videoStream={videoStream}
          mirrorWebcam={settings.mirrorWebcam}
          onRequestCamera={requestCamera}
          onSwitchToMouse={() => {
            updateSettings({ inputMode: 'mouse' });
            setShowCalibration(false);
            if (hud.state === 'paused') resumeRun();
          }}
          onShotStart={() => {
            setShowCalibration(false);
            if (hud.state === 'paused') resumeRun();
            else handleStart();
          }}
          onClose={() => setShowCalibration(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={settings}
          progress={progress}
          onUpdateSettings={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}
    </ArenaShell>
  );
}
