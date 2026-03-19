import React, { useEffect, useRef, useState } from 'react';
import { useHandTracking } from './hooks/useHandTracking';
import { useAppStore } from './store';
import * as THREE from 'three';

export function CameraTracker() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { landmarker, isReady } = useHandTracking(videoRef);
  const setLandmarks = useAppStore((state) => state.setLandmarks);
  const setCurrentMode = useAppStore((state) => state.setCurrentMode);
  const addStroke = useAppStore((state) => state.addStroke);
  const addPointToCurrentStroke = useAppStore((state) => state.addPointToCurrentStroke);
  const eraseStrokesNear = useAppStore((state) => state.eraseStrokesNear);
  const setCameraReady = useAppStore((state) => state.setCameraReady);

  const [permissionGranted, setPermissionGranted] = useState<boolean | null>(null);

  const requestRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);

  useEffect(() => {
    async function setupCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play();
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
  }, []);

  useEffect(() => {
    if (!landmarker || !isReady || !videoRef.current) return;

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

        if (results.landmarks) {
          setLandmarks(results.landmarks);
          handleGestures(results.landmarks);
        } else {
          setLandmarks([]);
          setCurrentMode('idle');
        }
      }

      requestRef.current = requestAnimationFrame(processFrame);
    };

    requestRef.current = requestAnimationFrame(processFrame);

    return () => {
      cancelAnimationFrame(requestRef.current);
    };
  }, [landmarker, isReady]);

  const distance = (p1: any, p2: any) => {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    const dz = p1.z - p2.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };

  const isIndexExtended = (landmarks: any[]) => {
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
  };

  const isFist = (landmarks: any[]) => {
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
  };

  const currentModeRef = useRef<'idle' | 'drawing' | 'erasing'>('idle');

  const handleGestures = (landmarksList: any[][]) => {
    if (landmarksList.length === 0) {
      if (currentModeRef.current !== 'idle') {
        currentModeRef.current = 'idle';
        setCurrentMode('idle');
      }
      return;
    }

    // Use the first hand for gestures
    const hand = landmarksList[0];
    const indexTip = hand[8];
    const point = { x: indexTip.x, y: indexTip.y, z: indexTip.z };

    if (isFist(hand)) {
      if (currentModeRef.current !== 'erasing') {
        currentModeRef.current = 'erasing';
        setCurrentMode('erasing');
      }
      // Erase near the fist center (approximate with index mcp)
      const fistCenter = hand[5];
      const fistPoint = { x: fistCenter.x, y: fistCenter.y, z: fistCenter.z };
      eraseStrokesNear(fistPoint, 0.1); // 0.1 normalized radius
    } else if (isIndexExtended(hand)) {
      if (currentModeRef.current !== 'drawing') {
        currentModeRef.current = 'drawing';
        setCurrentMode('drawing');
        addStroke({
          id: Math.random().toString(36).substring(7),
          points: [point],
          color: '#00ff00',
        });
      } else {
        addPointToCurrentStroke(point);
      }
    } else {
      if (currentModeRef.current !== 'idle') {
        currentModeRef.current = 'idle';
        setCurrentMode('idle');
      }
    }
  };

  return (
    <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="w-full h-full object-fill transform scale-x-[-1]"
      />
      {permissionGranted === false && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 text-white z-50">
          <div className="text-center p-6 bg-zinc-900 rounded-2xl shadow-xl max-w-md">
            <h2 className="text-2xl font-semibold mb-4 text-red-400">Camera Access Denied</h2>
            <p className="text-zinc-300">
              This app requires camera access to track your hands for 3D drawing. Please enable camera permissions in your browser settings and reload.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
