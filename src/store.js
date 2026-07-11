import { create } from 'zustand';

// Generate unique IDs without crypto dependency
let idCounter = 0;
const generateId = () => `stroke_${Date.now()}_${++idCounter}`;

// Color palette for drawing
export const COLORS = [
  '#00ff88', '#ff3366', '#3399ff', '#ffcc00', '#ff6600',
  '#cc33ff', '#00ccff', '#ff0066', '#33ff33', '#ffffff',
];

export const BRUSH_SIZES = [2, 4, 6, 8, 12, 16];

export const useAppStore = create((set, get) => ({
  // Hand tracking state
  landmarks: [],
  setLandmarks: (landmarks) => set({ landmarks }),

  // Drawing state
  strokes: [],
  undoStack: [],
  currentStrokeId: null,

  // Settings
  currentColor: COLORS[0],
  setCurrentColor: (color) => set({ currentColor: color }),
  brushSize: 4,
  setBrushSize: (size) => set({ brushSize: size }),

  // Input mode: 'hand' | 'touch'
  inputMode: 'touch',
  setInputMode: (mode) => set({ inputMode: mode }),

  // Drawing mode: 'idle' | 'drawing' | 'erasing'
  currentMode: 'drawing',
  setCurrentMode: (mode) => set({ currentMode: mode }),

  // Camera state
  cameraReady: false,
  setCameraReady: (ready) => set({ cameraReady: ready }),

  // Model loading state
  modelLoading: true,
  setModelLoading: (loading) => set({ modelLoading: loading }),

  // UI state
  showToolbar: true,
  setShowToolbar: (show) => set({ showToolbar: show }),

  // Stroke operations — optimized to mutate in place where possible
  addStroke: (stroke) => {
    const state = get();
    set({
      strokes: [...state.strokes, stroke],
      currentStrokeId: stroke.id,
      undoStack: [], // Clear redo on new action
    });
  },

  addPointToCurrentStroke: (point) => {
    const state = get();
    const { strokes, currentStrokeId } = state;
    if (!currentStrokeId || strokes.length === 0) return;
    
    const lastStroke = strokes[strokes.length - 1];
    if (lastStroke.id !== currentStrokeId) return;
    
    // Throttle: skip if too close to last point (performance)
    const lastPoint = lastStroke.points[lastStroke.points.length - 1];
    if (lastPoint) {
      const dx = point.x - lastPoint.x;
      const dy = point.y - lastPoint.y;
      if (Math.sqrt(dx * dx + dy * dy) < 0.003) return; // Skip tiny movements
    }
    
    // Mutate in place for performance (60fps updates)
    lastStroke.points.push(point);
    // Force a shallow copy of strokes array to trigger re-render
    set({ strokes: [...strokes] });
  },

  finishStroke: () => {
    set({ currentStrokeId: null });
  },

  eraseStrokesNear: (point, radius) => {
    const state = get();
    const toRemove = [];
    const remaining = state.strokes.filter((stroke) => {
      const shouldRemove = stroke.points.some((p) => {
        const dx = p.x - point.x;
        const dy = p.y - point.y;
        return Math.sqrt(dx * dx + dy * dy) < radius;
      });
      if (shouldRemove) toRemove.push(stroke);
      return !shouldRemove;
    });
    
    if (toRemove.length > 0) {
      set({
        strokes: remaining,
        undoStack: [...state.undoStack, ...toRemove],
      });
    }
  },

  clearAll: () => {
    const state = get();
    if (state.strokes.length === 0) return;
    set({
      undoStack: [...state.undoStack, ...state.strokes],
      strokes: [],
      currentStrokeId: null,
    });
  },

  undo: () => {
    const state = get();
    if (state.strokes.length === 0) return;
    const lastStroke = state.strokes[state.strokes.length - 1];
    set({
      strokes: state.strokes.slice(0, -1),
      undoStack: [...state.undoStack, lastStroke],
      currentStrokeId: null,
    });
  },

  redo: () => {
    const state = get();
    if (state.undoStack.length === 0) return;
    const lastUndo = state.undoStack[state.undoStack.length - 1];
    set({
      strokes: [...state.strokes, lastUndo],
      undoStack: state.undoStack.slice(0, -1),
    });
  },
}));
