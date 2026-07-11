import React, { useEffect, useState, useCallback } from 'react';
import { CameraTracker } from './CameraTracker';
import { Scene } from './Scene';
import { TouchCanvas } from './TouchCanvas';
import { useAppStore, COLORS, BRUSH_SIZES } from './store';
import {
  Pencil,
  Eraser,
  Hand,
  Undo2,
  Redo2,
  Trash2,
  Camera,
  MousePointer2,
  Paintbrush,
} from 'lucide-react';

function LoadingScreen() {
  return (
    <div className="loading-screen">
      <div className="loading-logo">
        <Paintbrush size={36} color="#fff" strokeWidth={2} />
      </div>
      <div className="loading-text">
        <h2>Air Canvas</h2>
        <p>Loading hand tracking model…</p>
      </div>
      <div className="loading-bar-track">
        <div className="loading-bar-fill" />
      </div>
    </div>
  );
}

function ModeBadge() {
  const currentMode = useAppStore((state) => state.currentMode);
  const inputMode = useAppStore((state) => state.inputMode);

  if (inputMode === 'touch') return null;

  return (
    <div className={`mode-badge ${currentMode}`}>
      <div className={`mode-dot ${currentMode}`} />
      <span>
        {currentMode === 'drawing'
          ? 'Drawing'
          : currentMode === 'erasing'
          ? 'Erasing'
          : 'Idle'}
      </span>
    </div>
  );
}

function Toolbar() {
  const currentMode = useAppStore((state) => state.currentMode);
  const setCurrentMode = useAppStore((state) => state.setCurrentMode);
  const currentColor = useAppStore((state) => state.currentColor);
  const setCurrentColor = useAppStore((state) => state.setCurrentColor);
  const brushSize = useAppStore((state) => state.brushSize);
  const setBrushSize = useAppStore((state) => state.setBrushSize);
  const inputMode = useAppStore((state) => state.inputMode);
  const setInputMode = useAppStore((state) => state.setInputMode);
  const strokes = useAppStore((state) => state.strokes);
  const undoStack = useAppStore((state) => state.undoStack);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);
  const clearAll = useAppStore((state) => state.clearAll);

  return (
    <div className="toolbar">
      {/* Input Mode Toggle */}
      <div className="mode-toggle">
        <button
          className={`mode-toggle-btn ${inputMode === 'touch' ? 'active' : ''}`}
          onClick={() => setInputMode('touch')}
          title="Draw with mouse/touch"
        >
          <MousePointer2 size={14} />
          <span className="btn-text">Draw</span>
        </button>
        <button
          className={`mode-toggle-btn ${inputMode === 'hand' ? 'active' : ''}`}
          onClick={() => setInputMode('hand')}
          title="Draw with hand tracking"
        >
          <Camera size={14} />
          <span className="btn-text">Hands</span>
        </button>
      </div>

      <div className="toolbar-divider" />

      {/* Drawing Tools (only in touch mode) */}
      {inputMode === 'touch' && (
        <>
          <button
            className={`glass-btn icon-only ${currentMode !== 'erasing' ? 'active' : ''}`}
            onClick={() => setCurrentMode('drawing')}
            title="Pen tool"
          >
            <Pencil size={16} />
          </button>
          <button
            className={`glass-btn icon-only ${currentMode === 'erasing' ? 'active' : ''}`}
            onClick={() => setCurrentMode('erasing')}
            title="Eraser tool"
          >
            <Eraser size={16} />
          </button>

          <div className="toolbar-divider" />
        </>
      )}

      {/* Color Picker */}
      <div className="color-picker">
        {COLORS.map((color) => (
          <button
            key={color}
            className={`color-swatch ${currentColor === color ? 'active' : ''}`}
            style={{ backgroundColor: color, color: color }}
            onClick={() => setCurrentColor(color)}
            title={color}
          />
        ))}
      </div>

      <div className="toolbar-divider" />

      {/* Brush Size */}
      <div className="brush-sizes">
        {BRUSH_SIZES.map((size) => (
          <button
            key={size}
            className={`brush-dot ${brushSize === size ? 'active' : ''}`}
            onClick={() => setBrushSize(size)}
            title={`${size}px`}
          >
            <div
              className="brush-dot-inner"
              style={{ width: Math.max(4, size), height: Math.max(4, size) }}
            />
          </button>
        ))}
      </div>

      <div className="toolbar-divider" />

      {/* Actions */}
      <button
        className="glass-btn icon-only"
        onClick={undo}
        disabled={strokes.length === 0}
        title="Undo (Ctrl+Z)"
        style={{ opacity: strokes.length === 0 ? 0.3 : 1 }}
      >
        <Undo2 size={16} />
      </button>
      <button
        className="glass-btn icon-only"
        onClick={redo}
        disabled={undoStack.length === 0}
        title="Redo (Ctrl+Y)"
        style={{ opacity: undoStack.length === 0 ? 0.3 : 1 }}
      >
        <Redo2 size={16} />
      </button>
      <button
        className="glass-btn icon-only danger"
        onClick={clearAll}
        disabled={strokes.length === 0}
        title="Clear all"
        style={{ opacity: strokes.length === 0 ? 0.3 : 1 }}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

function Instructions() {
  const inputMode = useAppStore((state) => state.inputMode);

  if (inputMode === 'hand') {
    return (
      <div className="instructions-tooltip">
        <span>
          <strong>☝️ Draw:</strong> Extend index finger
        </span>
        <div className="sep" />
        <span>
          <strong>✊ Erase:</strong> Close hand (fist)
        </span>
      </div>
    );
  }

  return (
    <div className="instructions-tooltip">
      <span>
        Click &amp; drag to draw
      </span>
      <div className="sep" />
      <span>
        <kbd>Ctrl</kbd>+<kbd>Z</kbd> Undo
      </span>
      <div className="sep" />
      <span>
        <kbd>Ctrl</kbd>+<kbd>Y</kbd> Redo
      </span>
    </div>
  );
}

export default function App() {
  const inputMode = useAppStore((state) => state.inputMode);
  const modelLoading = useAppStore((state) => state.modelLoading);
  const cameraReady = useAppStore((state) => state.cameraReady);
  const undo = useAppStore((state) => state.undo);
  const redo = useAppStore((state) => state.redo);
  const setCurrentMode = useAppStore((state) => state.setCurrentMode);
  const [showInstructions, setShowInstructions] = useState(true);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z') {
          e.preventDefault();
          undo();
        } else if (e.key === 'y') {
          e.preventDefault();
          redo();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  // Set default mode for touch input
  useEffect(() => {
    if (inputMode === 'touch') {
      setCurrentMode('drawing');
    }
  }, [inputMode, setCurrentMode]);

  // Auto-hide instructions after 8s
  useEffect(() => {
    const timer = setTimeout(() => setShowInstructions(false), 8000);
    return () => clearTimeout(timer);
  }, [inputMode]);

  // Reset instructions visibility on mode change
  useEffect(() => {
    setShowInstructions(true);
  }, [inputMode]);

  // Show loading only in hand mode
  const showLoading = inputMode === 'hand' && modelLoading;

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100vh',
        background: inputMode === 'touch'
          ? 'radial-gradient(ellipse at 30% 20%, #111118 0%, #0a0a0f 60%, #050508 100%)'
          : '#0a0a0f',
        overflow: 'hidden',
      }}
    >
      {showLoading && <LoadingScreen />}

      {/* Camera (hand mode only) */}
      <CameraTracker />

      {/* 3D Scene (hand mode only, after camera ready) */}
      {inputMode === 'hand' && cameraReady && <Scene />}

      {/* 2D Canvas (touch mode only) */}
      <TouchCanvas />

      {/* Grid pattern for touch mode background */}
      {inputMode === 'touch' && (
        <svg
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            zIndex: 1,
            pointerEvents: 'none',
            opacity: 0.04,
          }}
        >
          <defs>
            <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <circle cx="20" cy="20" r="0.5" fill="white" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      )}

      {/* Header */}
      <div className="header">
        <div className="header-title">
          <div className="header-title-icon">
            <Paintbrush size={18} color="#fff" strokeWidth={2.5} />
          </div>
          <div>
            <h1>Air Canvas</h1>
            <div className="subtitle">
              {inputMode === 'hand' ? 'Hand Tracking Mode' : 'Touch / Mouse Mode'}
            </div>
          </div>
        </div>
      </div>

      {/* Mode Badge (hand mode only) */}
      <ModeBadge />

      {/* Bottom Toolbar */}
      <Toolbar />

      {/* Instructions */}
      {showInstructions && <Instructions />}
    </div>
  );
}
