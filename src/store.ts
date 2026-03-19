import { create } from 'zustand';
import * as THREE from 'three';

export type Landmark = { x: number; y: number; z: number };

export type Stroke = {
  id: string;
  points: Landmark[];
  color: string;
};

interface AppState {
  landmarks: Landmark[][];
  setLandmarks: (landmarks: Landmark[][]) => void;
  strokes: Stroke[];
  addStroke: (stroke: Stroke) => void;
  addPointToCurrentStroke: (point: Landmark) => void;
  eraseStrokesNear: (point: Landmark, radius: number) => void;
  currentMode: 'idle' | 'drawing' | 'erasing';
  setCurrentMode: (mode: 'idle' | 'drawing' | 'erasing') => void;
  cameraReady: boolean;
  setCameraReady: (ready: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  landmarks: [],
  setLandmarks: (landmarks) => set({ landmarks }),
  strokes: [],
  addStroke: (stroke) => set((state) => ({ strokes: [...state.strokes, stroke] })),
  addPointToCurrentStroke: (point) =>
    set((state) => {
      const strokes = [...state.strokes];
      if (strokes.length > 0) {
        strokes[strokes.length - 1].points.push(point);
      }
      return { strokes };
    }),
  eraseStrokesNear: (point, radius) =>
    set((state) => {
      const remainingStrokes = state.strokes.filter((stroke) => {
        return !stroke.points.some((p) => {
          const dx = p.x - point.x;
          const dy = p.y - point.y;
          const dz = p.z - point.z;
          return Math.sqrt(dx * dx + dy * dy + dz * dz) < radius;
        });
      });
      return { strokes: remainingStrokes };
    }),
  currentMode: 'idle',
  setCurrentMode: (mode) => set({ currentMode: mode }),
  cameraReady: false,
  setCameraReady: (ready) => set({ cameraReady: ready }),
}));
