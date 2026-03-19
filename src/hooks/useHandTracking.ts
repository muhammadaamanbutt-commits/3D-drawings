import { useEffect, useRef, useState } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export function useHandTracking(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const [landmarker, setLandmarker] = useState<HandLandmarker | null>(null);
  const [isReady, setIsReady] = useState(false);
  const requestRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);

  useEffect(() => {
    let active = true;
    const initLandmarker = async () => {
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
