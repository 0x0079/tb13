import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { applyAnimation } from "./animations";
import { buildMaterial } from "./materials";
import { useStudio } from "./store";
import type { Layer } from "./types";

interface LayerMeshProps {
  layer: Layer;
  selected: boolean;
}

function LayerMesh({ layer, selected }: LayerMeshProps) {
  const geometries = useMemo(() => {
    if (layer.shapes.length === 0) return [];
    return layer.shapes.map(
      (shape) =>
        new THREE.ExtrudeGeometry(shape, {
          depth: Math.max(layer.thickness, 0.001),
          bevelEnabled: layer.bevelSize > 0,
          bevelSize: layer.bevelSize,
          bevelThickness: layer.bevelSize,
          bevelSegments: Math.max(1, layer.bevelSegments),
          curveSegments: 4,
        })
    );
    // Geometry rebuilds whenever extrude params change.
  }, [layer.shapes, layer.thickness, layer.bevelSize, layer.bevelSegments]);

  const material = useMemo(
    () => buildMaterial(layer.materialId, layer.colorOverride ?? layer.hex),
    [layer.materialId, layer.colorOverride, layer.hex]
  );

  if (!layer.visible) return null;

  return (
    <group position={[0, 0, layer.zOffset]}>
      {geometries.map((geo, i) => (
        <mesh key={i} geometry={geo} material={material} castShadow receiveShadow />
      ))}
      {selected && geometries.length > 0 && (
        <mesh geometry={geometries[0]} position={[0, 0, -0.001]}>
          <meshBasicMaterial color="#d06458" wireframe transparent opacity={0.6} />
        </mesh>
      )}
    </group>
  );
}

export interface ExtrudedMedalHandle {
  group: THREE.Group | null;
}

interface Props {
  groupRef: React.MutableRefObject<THREE.Group | null>;
}

export function ExtrudedMedal({ groupRef }: Props) {
  const layers = useStudio((s) => s.layers);
  const selected = useStudio((s) => s.selectedIds);
  const animation = useStudio((s) => s.animation);
  const speed = useStudio((s) => s.animSpeed);
  const inner = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const g = inner.current;
    if (!g) return;
    elapsed.current += delta;
    applyAnimation(g, animation, elapsed.current, speed);
  });

  const elapsed = useRef(0);

  return (
    <group
      ref={(node) => {
        inner.current = node;
        groupRef.current = node;
      }}
    >
      {layers.map((layer) => (
        <LayerMesh key={layer.id} layer={layer} selected={selected.has(layer.id)} />
      ))}
    </group>
  );
}
