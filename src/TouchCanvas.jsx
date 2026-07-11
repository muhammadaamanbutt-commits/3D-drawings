import React, { useRef, useCallback, useEffect, useState } from 'react';
import { useAppStore } from './store';

/**
 * TouchCanvas: A high-performance 2D canvas for mouse/touch drawing.
 * Uses HTML5 Canvas API for smooth 60fps drawing.
 */
export function TouchCanvas() {
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);
  const [eraserPos, setEraserPos] = useState(null);

  const inputMode = useAppStore((state) => state.inputMode);
  const currentMode = useAppStore((state) => state.currentMode);
  const strokes = useAppStore((state) => state.strokes);
  const brushSize = useAppStore((state) => state.brushSize);

  // Use a ref to always have access to latest strokes for redraw
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;

  const brushSizeRef = useRef(brushSize);
  brushSizeRef.current = brushSize;

  // Core redraw function — reads from refs so it's never stale
  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const currentStrokes = strokesRef.current;
    const currentBrushSize = brushSizeRef.current;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(dpr, dpr);

    const w = window.innerWidth;
    const h = window.innerHeight;

    currentStrokes.forEach((stroke) => {
      if (stroke.points.length < 2) return;

      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.lineWidth || currentBrushSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = 0.9;

      ctx.beginPath();
      const pts = stroke.points;

      // Convert normalized coords to screen coords
      const screenPts = pts.map((p) => ({
        x: (1 - p.x) * w,
        y: p.y * h,
      }));

      if (screenPts.length === 2) {
        ctx.moveTo(screenPts[0].x, screenPts[0].y);
        ctx.lineTo(screenPts[1].x, screenPts[1].y);
      } else {
        ctx.moveTo(screenPts[0].x, screenPts[0].y);
        for (let i = 1; i < screenPts.length - 1; i++) {
          const xc = (screenPts[i].x + screenPts[i + 1].x) / 2;
          const yc = (screenPts[i].y + screenPts[i + 1].y) / 2;
          ctx.quadraticCurveTo(screenPts[i].x, screenPts[i].y, xc, yc);
        }
        const last = screenPts[screenPts.length - 1];
        ctx.lineTo(last.x, last.y);
      }

      ctx.stroke();
      ctx.globalAlpha = 1;
    });

    ctx.restore();
  }, []); // No deps — reads from refs

  // Resize canvas to fill screen
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      redraw();
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [redraw]);

  // Redraw all strokes when strokes change
  useEffect(() => {
    redraw();
  }, [strokes, redraw]);

  const getPointFromEvent = useCallback((e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, z: 0 };
    const rect = canvas.getBoundingClientRect();
    let clientX, clientY;

    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    // Normalize to 0-1 range (mirrored X for camera consistency)
    const x = 1 - (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;

    return { x, y, z: 0 };
  }, []);

  const handleStart = useCallback((e) => {
    e.preventDefault();
    const point = getPointFromEvent(e);
    const state = useAppStore.getState();

    if (state.currentMode === 'erasing') {
      state.eraseStrokesNear(point, 0.04);
      isDrawing.current = true;
      const cx = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
      const cy = e.clientY ?? e.touches?.[0]?.clientY ?? 0;
      setEraserPos({ x: cx, y: cy });
    } else {
      isDrawing.current = true;
      state.addStroke({
        id: `touch_${Date.now()}_${Math.random().toString(36).substring(7)}`,
        points: [point],
        color: state.currentColor,
        lineWidth: state.brushSize,
      });
    }
  }, [getPointFromEvent]);

  const handleMove = useCallback((e) => {
    e.preventDefault();
    if (!isDrawing.current) {
      // Still track eraser cursor position
      const state = useAppStore.getState();
      if (state.currentMode === 'erasing') {
        setEraserPos({ x: e.clientX, y: e.clientY });
      }
      return;
    }

    const point = getPointFromEvent(e);
    const state = useAppStore.getState();

    if (state.currentMode === 'erasing') {
      state.eraseStrokesNear(point, 0.04);
      const cx = e.clientX ?? e.touches?.[0]?.clientX ?? 0;
      const cy = e.clientY ?? e.touches?.[0]?.clientY ?? 0;
      setEraserPos({ x: cx, y: cy });
    } else {
      state.addPointToCurrentStroke(point);
    }
  }, [getPointFromEvent]);

  const handleEnd = useCallback((e) => {
    e.preventDefault();
    if (isDrawing.current) {
      isDrawing.current = false;
      useAppStore.getState().finishStroke();
    }
  }, []);

  if (inputMode !== 'touch') return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        className={`touch-canvas-overlay ${currentMode === 'erasing' ? 'erasing' : ''}`}
        onMouseDown={handleStart}
        onMouseMove={handleMove}
        onMouseUp={handleEnd}
        onMouseLeave={handleEnd}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={handleEnd}
        onTouchCancel={handleEnd}
      />
      {currentMode === 'erasing' && eraserPos && (
        <div
          className="eraser-cursor"
          style={{
            left: eraserPos.x,
            top: eraserPos.y,
            width: 40,
            height: 40,
          }}
        />
      )}
    </>
  );
}
