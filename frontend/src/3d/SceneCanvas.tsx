import { Canvas } from "@react-three/fiber";
import { Environment, OrbitControls } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";
import { ExtrudedMedal } from "./ExtrudedMedal";
import { useStudio } from "./store";

const CAMERA_PRESETS = {
  front: { position: [0, 0, 8] as [number, number, number], fov: 35 },
  iso: { position: [5, 4, 7] as [number, number, number], fov: 35 },
  free: { position: [3, 3, 8] as [number, number, number], fov: 40 },
};

interface Props {
  rootRef: React.MutableRefObject<THREE.Group | null>;
}

export function SceneCanvas({ rootRef }: Props) {
  const background = useStudio((s) => s.background);
  const transparent = useStudio((s) => s.transparentBg);
  const camPreset = useStudio((s) => s.cameraPreset);
  const env = useStudio((s) => s.envPreset);
  const sceneRef = useRef<THREE.Scene | null>(null);

  const camera = CAMERA_PRESETS[camPreset];

  return (
    <Canvas
      shadows
      camera={camera}
      gl={{ alpha: true, preserveDrawingBuffer: true, antialias: true }}
      onCreated={({ scene }) => {
        sceneRef.current = scene;
      }}
      style={{ background: transparent ? "transparent" : background }}
    >
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 8, 5]} intensity={1.2} castShadow />
      <directionalLight position={[-5, 3, -2]} intensity={0.5} />
      {/* drei's preset literal union isn't exported; cast through unknown is safe — values come from a static list. */}
      <Environment preset={env as unknown as "studio"} />
      <ExtrudedMedal groupRef={rootRef} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.1} />
    </Canvas>
  );
}
