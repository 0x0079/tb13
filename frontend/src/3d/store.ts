import { create } from "zustand";
import type { ColorLayerInput } from "./pixels-to-paths";
import type { AnimationId } from "./animations";
import type { MaterialId } from "./materials";
import type { CameraPreset, Layer, StudioState } from "./types";

type Updater<T> = T | ((prev: T) => T);

interface StudioActions {
  init: (inputs: ColorLayerInput[]) => void;
  selectLayer: (id: string, additive: boolean) => void;
  patchLayer: (id: string, patch: Partial<Layer>) => void;
  patchSelected: (patch: Partial<Layer>) => void;
  setAnimation: (id: AnimationId) => void;
  setAnimSpeed: (v: number) => void;
  setBackground: (hex: string) => void;
  setTransparentBg: (v: boolean) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setEnvPreset: (preset: string) => void;
}

const DEFAULT_MATERIAL: MaterialId = "polishedGold";

const ALT_MATERIALS: MaterialId[] = [
  "polishedGold",
  "brushedSilver",
  "bronze",
  "chrome",
  "plastic",
];

function mkLayer(input: ColorLayerInput, index: number): Layer {
  return {
    id: `layer-${index}-${input.hex.replace("#", "")}`,
    hex: input.hex,
    shapes: input.shapes,
    pixelCount: input.pixelCount,
    thickness: index === 0 ? 0.6 : 0.3,
    bevelSize: 0.04,
    bevelSegments: 2,
    materialId: index === 0 ? DEFAULT_MATERIAL : ALT_MATERIALS[index % ALT_MATERIALS.length],
    zOffset: index * 0.05,
    visible: true,
    colorOverride: null,
  };
}

export const useStudio = create<StudioState & StudioActions>((set, get) => ({
  layers: [],
  selectedIds: new Set(),
  animation: "rotateY",
  animSpeed: 0.6,
  background: "#1f2229",
  transparentBg: false,
  cameraPreset: "iso",
  envPreset: "studio",

  init: (inputs) => {
    set({
      layers: inputs.map(mkLayer),
      selectedIds: new Set(),
    });
  },

  selectLayer: (id, additive) => {
    const sel = new Set(additive ? get().selectedIds : []);
    if (sel.has(id)) sel.delete(id);
    else sel.add(id);
    set({ selectedIds: sel });
  },

  patchLayer: (id, patch) => {
    set({
      layers: get().layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    });
  },

  patchSelected: (patch) => {
    const sel = get().selectedIds;
    set({
      layers: get().layers.map((l) => (sel.has(l.id) ? { ...l, ...patch } : l)),
    });
  },

  setAnimation: (id) => set({ animation: id }),
  setAnimSpeed: (v) => set({ animSpeed: v }),
  setBackground: (hex) => set({ background: hex }),
  setTransparentBg: (v) => set({ transparentBg: v }),
  setCameraPreset: (preset) => set({ cameraPreset: preset }),
  setEnvPreset: (preset) => set({ envPreset: preset }),
}));

// re-export for convenience to consumers
export type { Updater };
