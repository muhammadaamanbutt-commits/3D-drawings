import React from 'react';
import { CameraTracker } from './CameraTracker';
import { Scene } from './Scene';
import { useAppStore } from './store';
import { Pencil, Eraser, Hand } from 'lucide-react';

export default function App() {
  const currentMode = useAppStore((state) => state.currentMode);
  const cameraReady = useAppStore((state) => state.cameraReady);

  return (
    <div className="relative w-full h-screen bg-zinc-900 overflow-hidden font-sans text-white">
      <CameraTracker />
      {cameraReady && <Scene />}

      {/* UI Overlay */}
      <div className="absolute top-6 left-6 z-20 flex flex-col gap-4">
        <h1 className="text-2xl font-bold tracking-tight drop-shadow-md">Hand Tracking 3D Drawer</h1>
        <div className="flex items-center gap-3 bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 w-fit">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-zinc-800">
            {currentMode === 'drawing' ? (
              <Pencil className="w-4 h-4 text-green-400" />
            ) : currentMode === 'erasing' ? (
              <Eraser className="w-4 h-4 text-red-400" />
            ) : (
              <Hand className="w-4 h-4 text-blue-400" />
            )}
          </div>
          <span className="text-sm font-medium uppercase tracking-wider text-zinc-200">
            {currentMode === 'drawing' ? 'Drawing' : currentMode === 'erasing' ? 'Erasing' : 'Idle'}
          </span>
        </div>
      </div>

      {/* Instructions */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 bg-black/40 backdrop-blur-md px-6 py-3 rounded-2xl border border-white/10 text-center">
        <p className="text-sm text-zinc-300">
          <span className="font-semibold text-white">Draw:</span> Extend index finger
          <span className="mx-3 opacity-50">|</span>
          <span className="font-semibold text-white">Erase:</span> Close hand (fist)
        </p>
      </div>
    </div>
  );
}
