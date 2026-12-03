import type { ReactNode, RefObject } from 'react';

interface ArenaShellProps {
  webglMountRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  isPlaying: boolean;
  launchFlashTick: number;
  children: ReactNode;
}

export function ArenaShell({
  webglMountRef,
  canvasRef,
  isPlaying,
  launchFlashTick,
  children,
}: ArenaShellProps) {
  return (
    <main className="relative w-full h-full overflow-hidden bg-bg">
      {/* Isolated Full-Bleed Three.js WebGL 3D Citadel Viewport */}
      <div
        ref={webglMountRef}
        data-testid="webgl-viewport"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Transparent 2D Tactical Crosshair & Input Overlay Canvas */}
      <canvas
        ref={canvasRef}
        tabIndex={0}
        data-testid="game-canvas"
        aria-label="3D citadel battle arena"
        className={`absolute inset-0 block w-full h-full outline-none ${
          isPlaying ? 'cursor-none' : 'cursor-default'
        }`}
      />

      {children}

      {launchFlashTick > 0 && (
        <div
          key={launchFlashTick}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 bg-danger-light animate-flash-fade"
        />
      )}
    </main>
  );
}
