import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useHandTracking } from './hooks/useHandTracking';
import { useAppStore } from './store';

export function CameraTracker() {
  const videoRef = useRef(null);
  const { landmarker, isReady } = useHandTracking(videoRef);
  const setLandmarks = useAppStore((state) => state.setLandmarks);
  const setCurrentMode = useAppStore((state) => state.setCurrentMode);
  const addStroke = useAppStore((state) => state.addStroke);
  const addPointToCurrentStroke = useAppStore((state) => state.addPointToCurrentStroke);
  const eraseStrokesNear = useAppStore((state) => state.eraseStrokesNear);
  const setCameraReady = useAppStore((state) => state.setCameraReady);
  const finishStroke = useAppStore((state) => state.finishStroke);
  const inputMode = useAppStore((state) => state.inputMode);

  const [permissionGranted, setPermissionGranted] = useState(null);

  const requestRef = useRef(0);
  const lastVideoTimeRef = useRef(-1);
  const currentModeRef = useRef('idle');

  useEffect(() => {
    // Only set up camera in hand tracking mode
    if (inputMode !== 'hand') return;

    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            if (videoRef.current) {
              videoRef.current.play();
            }
            setCameraReady(true);
            setPermissionGranted(true);
          };
        }
      } catch (err) {
        console.error('Error accessing camera:', err);
        setPermissionGranted(false);
      }
    }
    setupCamera();

    return () => {
      // Stop camera when switching away
      if (videoRef.current && videoRef.current.srcObject) {
        videoRef.current.srcObject.getTracks().forEach((track) => track.stop());
      }
    };
  }, [inputMode]);

  const distance = useCallback((p1, p2) => {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    const dz = p1.z - p2.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }, []);

  const isIndexExtended = useCallback((landmarks) => {
    const wrist = landmarks[0];
    const indexTip = landmarks[8];
    const indexPip = landmarks[6];
    const middleTip = landmarks[12];
    const middlePip = landmarks[10];
    const ringTip = landmarks[16];
    const ringPip = landmarks[14];
    const pinkyTip = landmarks[20];
    const pinkyPip = landmarks[18];

    const isIndexUp = distance(wrist, indexTip) > distance(wrist, indexPip);
    const isMiddleDown = distance(wrist, middleTip) < distance(wrist, middlePip);
    const isRingDown = distance(wrist, ringTip) < distance(wrist, ringPip);
    const isPinkyDown = distance(wrist, pinkyTip) < distance(wrist, pinkyPip);

    return isIndexUp && isMiddleDown && isRingDown && isPinkyDown;
  }, [distance]);

  const isFist = useCallback((landmarks) => {
    const wrist = landmarks[0];
    const indexTip = landmarks[8];
    const indexPip = landmarks[6];
    const middleTip = landmarks[12];
    const middlePip = landmarks[10];
    const ringTip = landmarks[16];
    const ringPip = landmarks[14];
    const pinkyTip = landmarks[20];
    const pinkyPip = landmarks[18];

    const isIndexDown = distance(wrist, indexTip) < distance(wrist, indexPip);
    const isMiddleDown = distance(wrist, middleTip) < distance(wrist, middlePip);
    const isRingDown = distance(wrist, ringTip) < distance(wrist, ringPip);
    const isPinkyDown = distance(wrist, pinkyTip) < distance(wrist, pinkyPip);

    return isIndexDown && isMiddleDown && isRingDown && isPinkyDown;
  }, [distance]);

  const handleGestures = useCallback((landmarksList) => {
    if (landmarksList.length === 0) {
      if (currentModeRef.current !== 'idle') {
        currentModeRef.current = 'idle';
        setCurrentMode('idle');
        finishStroke();
      }
      return;
    }

    const hand = landmarksList[0];
    const indexTip = hand[8];
    const currentColor = useAppStore.getState().currentColor;
    const point = { x: indexTip.x, y: indexTip.y, z: indexTip.z };

    if (isFist(hand)) {
      if (currentModeRef.current !== 'erasing') {
        currentModeRef.current = 'erasing';
        setCurrentMode('erasing');
        finishStroke();
      }
      const fistCenter = hand[5];
      const fistPoint = { x: fistCenter.x, y: fistCenter.y, z: fistCenter.z };
      eraseStrokesNear(fistPoint, 0.15);
    } else if (isIndexExtended(hand)) {
      if (currentModeRef.current !== 'drawing') {
        currentModeRef.current = 'drawing';
        setCurrentMode('drawing');
        addStroke({
          id: `hand_${Date.now()}_${Math.random().toString(36).substring(7)}`,
          points: [point],
          color: currentColor,
        });
      } else {
        addPointToCurrentStroke(point);
      }
    } else {
      if (currentModeRef.current !== 'idle') {
        currentModeRef.current = 'idle';
        setCurrentMode('idle');
        finishStroke();
      }
    }
  }, [isFist, isIndexExtended, addStroke, addPointToCurrentStroke, eraseStrokesNear, setCurrentMode, finishStroke]);

  useEffect(() => {
    if (!landmarker || !isReady || !videoRef.current || inputMode !== 'hand') return;

    const processFrame = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        requestRef.current = requestAnimationFrame(processFrame);
        return;
      }

      const startTimeMs = performance.now();
      if (lastVideoTimeRef.current !== video.currentTime) {
        lastVideoTimeRef.current = video.currentTime;
        const results = landmarker.detectForVideo(video, startTimeMs);

        if (results.landmarks && results.landmarks.length > 0) {
          setLandmarks(results.landmarks);
          handleGestures(results.landmarks);
        } else {
          setLandmarks([]);
          if (currentModeRef.current !== 'idle') {
            currentModeRef.current = 'idle';
            setCurrentMode('idle');
            finishStroke();
          }
        }
      }

      requestRef.current = requestAnimationFrame(processFrame);
    };

    requestRef.current = requestAnimationFrame(processFrame);

    return () => {
      cancelAnimationFrame(requestRef.current);
    };
  }, [landmarker, isReady, inputMode, handleGestures]);

  // Don't render video in touch mode
  if (inputMode !== 'hand') return null;

  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          transform: 'scaleX(-1)',
        }}
      />
      {permissionGranted === false && (
        <div className="camera-denied">
          <div className="camera-denied-card">
            <h2>Camera Access Denied</h2>
            <p>
              This app requires camera access to track your hands for 3D drawing.
              Please enable camera permissions in your browser settings and reload.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
