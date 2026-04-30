import * as THREE from "three";

export type MaterialId =
  | "polishedGold"
  | "brushedSilver"
  | "bronze"
  | "chrome"
  | "glass"
  | "rubber"
  | "plastic"
  | "pearl"
  | "matte"
  | "holographic";

export interface MaterialPreset {
  id: MaterialId;
  label: string;
  build: (baseColor: string) => THREE.Material;
}

const physical = (params: THREE.MeshPhysicalMaterialParameters) =>
  new THREE.MeshPhysicalMaterial(params);

const standard = (params: THREE.MeshStandardMaterialParameters) =>
  new THREE.MeshStandardMaterial(params);

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: "polishedGold",
    label: "Polished Gold",
    build: () =>
      physical({
        color: "#f6c768",
        metalness: 1,
        roughness: 0.18,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      }),
  },
  {
    id: "brushedSilver",
    label: "Brushed Silver",
    build: () =>
      standard({
        color: "#d4d6db",
        metalness: 1,
        roughness: 0.42,
      }),
  },
  {
    id: "bronze",
    label: "Bronze",
    build: () =>
      standard({
        color: "#a55c2b",
        metalness: 1,
        roughness: 0.55,
      }),
  },
  {
    id: "chrome",
    label: "Chrome",
    build: () =>
      physical({
        color: "#e8edf2",
        metalness: 1,
        roughness: 0.04,
        clearcoat: 1,
        clearcoatRoughness: 0.0,
      }),
  },
  {
    id: "glass",
    label: "Glass",
    build: (baseColor) =>
      physical({
        color: baseColor,
        metalness: 0,
        roughness: 0.05,
        transmission: 0.9,
        thickness: 0.5,
        ior: 1.45,
        transparent: true,
        opacity: 0.6,
      }),
  },
  {
    id: "rubber",
    label: "Rubber",
    build: (baseColor) =>
      standard({
        color: baseColor,
        metalness: 0,
        roughness: 0.95,
      }),
  },
  {
    id: "plastic",
    label: "Plastic",
    build: (baseColor) =>
      physical({
        color: baseColor,
        metalness: 0,
        roughness: 0.35,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
      }),
  },
  {
    id: "pearl",
    label: "Pearl",
    build: (baseColor) =>
      physical({
        color: baseColor,
        metalness: 0.2,
        roughness: 0.25,
        iridescence: 0.7,
        iridescenceIOR: 1.3,
        clearcoat: 0.8,
      }),
  },
  {
    id: "matte",
    label: "Matte",
    build: (baseColor) =>
      standard({
        color: baseColor,
        metalness: 0,
        roughness: 1,
      }),
  },
  {
    id: "holographic",
    label: "Holographic",
    build: (baseColor) =>
      physical({
        color: baseColor,
        metalness: 0.85,
        roughness: 0.15,
        iridescence: 1,
        iridescenceIOR: 1.8,
        clearcoat: 1,
      }),
  },
];

export const MATERIAL_INDEX = new Map(MATERIAL_PRESETS.map((p) => [p.id, p]));

export function buildMaterial(id: MaterialId, baseColor: string): THREE.Material {
  const preset = MATERIAL_INDEX.get(id) ?? MATERIAL_PRESETS[0];
  return preset.build(baseColor);
}
