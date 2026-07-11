import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
import { useAppStore } from '../store';

export function useHandTracking(videoRef) {
  const [landmarker, setLandmarker] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const setModelLoading = useAppStore((state) => state.setModelLoading);

  useEffect(() => {
    let active = true;
    const initLandmarker = async () => {
      try {
        setModelLoading(true);
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        if (!active) return;

        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        if (!active) return;

        setLandmarker(handLandmarker);
        setIsReady(true);
        setModelLoading(false);
      } catch (err) {
        console.error('Failed to initialize hand tracking:', err);
        setModelLoading(false);
      }
    };

    initLandmarker();

    return () => {
      active = false;
      if (landmarker) {
        landmarker.close();
      }
    };
  }, []);

  return { landmarker, isReady };
}
