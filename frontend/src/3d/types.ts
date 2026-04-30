import type * as THREE from "three";
import type { MaterialId } from "./materials";
import type { AnimationId } from "./animations";

export interface Layer {
  id: string;
  hex: string;
  shapes: THREE.Shape[];
  pixelCount: number;
  thickness: number;
  bevelSize: number;
  bevelSegments: number;
  materialId: MaterialId;
  zOffset: number;
  visible: boolean;
  colorOverride: string | null;
}

export type CameraPreset = "front" | "iso" | "free";

export interface StudioState {
  layers: Layer[];
  selectedIds: Set<string>;
  animation: AnimationId;
  animSpeed: number;
  background: string;
  transparentBg: boolean;
  cameraPreset: CameraPreset;
  envPreset: string;
}
