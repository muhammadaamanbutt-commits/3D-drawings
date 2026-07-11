import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import { useAppStore } from './store';
import * as THREE from 'three';

const HAND_CONNECTIONS = [
  // Thumb
  [0, 1], [1, 2], [2, 3], [3, 4],
  // Index
  [0, 5], [5, 6], [6, 7], [7, 8],
  // Middle
  [0, 9], [9, 10], [10, 11], [11, 12],
  // Ring
  [0, 13], [13, 14], [14, 15], [15, 16],
  // Pinky
  [0, 17], [17, 18], [18, 19], [19, 20],
];

function HandOverlay() {
  const { viewport } = useThree();
  const linesRef = useRef(null);
  const pointsRef = useRef(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const landmarks = useAppStore.getState().landmarks;
    if (!landmarks || landmarks.length === 0) {
      if (linesRef.current) linesRef.current.visible = false;
      if (pointsRef.current) pointsRef.current.visible = false;
      return;
    }

    if (linesRef.current) linesRef.current.visible = true;
    if (pointsRef.current) pointsRef.current.visible = true;

    const positions = [];
    let pointIndex = 0;

    landmarks.forEach((hand) => {
      const points = hand.map((landmark) => {
        const x = (0.5 - landmark.x) * viewport.width;
        const y = -(landmark.y - 0.5) * viewport.height;
        const z = -landmark.z * 100;
        return new THREE.Vector3(x, y, z);
      });

      HAND_CONNECTIONS.forEach(([startIdx, endIdx]) => {
        positions.push(
          points[startIdx].x, points[startIdx].y, points[startIdx].z,
          points[endIdx].x, points[endIdx].y, points[endIdx].z
        );
      });

      points.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.scale.setScalar(i === 8 ? 1.5 : 1);
        dummy.updateMatrix();
        if (pointsRef.current) {
          pointsRef.current.setMatrixAt(pointIndex, dummy.matrix);
          pointsRef.current.setColorAt(
            pointIndex,
            i === 8 ? new THREE.Color('#00ff88') : new THREE.Color('#00ccff')
          );
        }
        pointIndex++;
      });
    });

    if (linesRef.current) {
      linesRef.current.geometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
      );
      linesRef.current.geometry.attributes.position.needsUpdate = true;
    }

    if (pointsRef.current) {
      pointsRef.current.count = pointIndex;
      pointsRef.current.instanceMatrix.needsUpdate = true;
      if (pointsRef.current.instanceColor) pointsRef.current.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      <lineSegments ref={linesRef}>
        <bufferGeometry />
        <lineBasicMaterial color="white" transparent opacity={0.6} linewidth={2} />
      </lineSegments>
      <instancedMesh ref={pointsRef} args={[undefined, undefined, 42]}>
        <sphereGeometry args={[0.04, 12, 12]} />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}

function Strokes() {
  const strokes = useAppStore((state) => state.strokes);
  const { viewport } = useThree();
  const brushSize = useAppStore((state) => state.brushSize);

  const mapTo3D = (landmark) => {
    const x = (0.5 - landmark.x) * viewport.width;
    const y = -(landmark.y - 0.5) * viewport.height;
    const z = -landmark.z * 100;
    return new THREE.Vector3(x, y, z);
  };

  return (
    <>
      {strokes.filter(s => s.points.length > 1).map((stroke) => (
        <Line
          key={stroke.id}
          points={stroke.points.map(mapTo3D)}
          color={stroke.color}
          lineWidth={stroke.lineWidth || brushSize}
          transparent
          opacity={0.9}
        />
      ))}
    </>
  );
}

function EraserIndicator() {
  const { viewport } = useThree();
  const meshRef = useRef(null);

  useFrame(() => {
    const { currentMode, landmarks } = useAppStore.getState();
    if (currentMode !== 'erasing' || !landmarks || landmarks.length === 0) {
      if (meshRef.current) meshRef.current.visible = false;
      return;
    }

    if (meshRef.current) {
      meshRef.current.visible = true;
      const hand = landmarks[0];
      const fistCenter = hand[5];
      const x = (0.5 - fistCenter.x) * viewport.width;
      const y = -(fistCenter.y - 0.5) * viewport.height;
      const z = -fistCenter.z * 100;
      meshRef.current.position.set(x, y, z);
    }
  });

  return (
    <mesh ref={meshRef} visible={false}>
      <sphereGeometry args={[viewport.width * 0.12, 32, 32]} />
      <meshBasicMaterial color="#ff3366" transparent opacity={0.2} />
    </mesh>
  );
}

export function Scene() {
  const inputMode = useAppStore((state) => state.inputMode);

  // Only render 3D scene in hand-tracking mode
  if (inputMode !== 'hand') return null;

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10,
        pointerEvents: 'none',
      }}
    >
      <Canvas
        orthographic
        camera={{ position: [0, 0, 100], zoom: 100 }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[10, 10, 5]} intensity={1} />
        <HandOverlay />
        <Strokes />
        <EraserIndicator />
      </Canvas>
    </div>
  );
}
