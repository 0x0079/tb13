import type { Group } from "three";

export type AnimationId = "none" | "rotateY" | "float" | "pulse" | "spin" | "tilt" | "wobble";

export interface AnimationOption {
  id: AnimationId;
  label: string;
}

export const ANIMATIONS: AnimationOption[] = [
  { id: "none", label: "None" },
  { id: "rotateY", label: "Rotate Y" },
  { id: "float", label: "Float" },
  { id: "pulse", label: "Pulse" },
  { id: "spin", label: "Spin" },
  { id: "tilt", label: "Tilt" },
  { id: "wobble", label: "Wobble" },
];

export function applyAnimation(
  group: Group,
  id: AnimationId,
  elapsed: number,
  speed: number
) {
  const t = elapsed * speed;
  // Reset any prior transform so switching animations doesn't leave stale state.
  group.position.set(0, 0, 0);
  group.scale.set(1, 1, 1);
  group.rotation.set(0, 0, 0);

  switch (id) {
    case "none":
      return;
    case "rotateY":
      group.rotation.y = t;
      break;
    case "float":
      group.position.y = Math.sin(t) * 0.3;
      group.rotation.y = Math.sin(t * 0.5) * 0.4;
      break;
    case "pulse": {
      const s = 1 + Math.sin(t * 2) * 0.06;
      group.scale.set(s, s, s);
      break;
    }
    case "spin":
      group.rotation.x = t * 0.3;
      group.rotation.y = t;
      group.rotation.z = t * 0.2;
      break;
    case "tilt":
      group.rotation.x = Math.sin(t) * 0.35;
      group.rotation.y = Math.cos(t * 0.7) * 0.5;
      break;
    case "wobble":
      group.rotation.z = Math.sin(t * 1.5) * 0.15;
      group.position.y = Math.sin(t * 2) * 0.15;
      break;
  }
}
