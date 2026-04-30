import * as THREE from "three";

export interface ColorLayerInput {
  hex: string;
  shapes: THREE.Shape[];
  pixelCount: number;
}

interface Edge {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

interface Loop {
  pts: [number, number][];
  area: number;
}

const RGBA_STRIDE = 4;

function pixelHex(pixels: Uint8ClampedArray, x: number, y: number, w: number): string | null {
  const off = (y * w + x) * RGBA_STRIDE;
  const a = pixels[off + 3];
  if (a === 0) return null;
  const r = pixels[off];
  const g = pixels[off + 1];
  const b = pixels[off + 2];
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function buildMaskByColor(pixels: Uint8ClampedArray, w: number, h: number): Map<string, Uint8Array> {
  const masks = new Map<string, Uint8Array>();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hex = pixelHex(pixels, x, y, w);
      if (!hex) continue;
      let m = masks.get(hex);
      if (!m) {
        m = new Uint8Array(w * h);
        masks.set(hex, m);
      }
      m[y * w + x] = 1;
    }
  }
  return masks;
}

function edgeKey(ax: number, ay: number, bx: number, by: number): string {
  return ax <= bx && (ax !== bx || ay <= by)
    ? `${ax},${ay}|${bx},${by}`
    : `${bx},${by}|${ax},${ay}`;
}

function collectBoundaryEdges(mask: Uint8Array, w: number, h: number): Edge[] {
  const edges: Edge[] = [];
  const at = (x: number, y: number) => (x < 0 || x >= w || y < 0 || y >= h ? 0 : mask[y * w + x]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      // Each cell occupies square [x,x+1] x [y,y+1] in pixel coords.
      // Compare with neighbours to find boundary edges.
      if (!at(x, y - 1)) edges.push({ ax: x, ay: y, bx: x + 1, by: y });          // top edge
      if (!at(x + 1, y)) edges.push({ ax: x + 1, ay: y, bx: x + 1, by: y + 1 });  // right edge
      if (!at(x, y + 1)) edges.push({ ax: x + 1, ay: y + 1, bx: x, by: y + 1 });  // bottom edge
      if (!at(x - 1, y)) edges.push({ ax: x, ay: y + 1, bx: x, by: y });          // left edge
    }
  }
  return edges;
}

function chainEdgesIntoLoops(edges: Edge[]): Loop[] {
  // Build adjacency: each directed edge starts at a vertex; chain by matching start/end.
  const remaining = new Map<string, Edge[]>();
  const keyOf = (x: number, y: number) => `${x},${y}`;

  for (const e of edges) {
    const k = keyOf(e.ax, e.ay);
    let list = remaining.get(k);
    if (!list) {
      list = [];
      remaining.set(k, list);
    }
    list.push(e);
  }

  const loops: Loop[] = [];

  while (remaining.size > 0) {
    const firstKey = remaining.keys().next().value!;
    const startBucket = remaining.get(firstKey)!;
    const start = startBucket.pop()!;
    if (startBucket.length === 0) remaining.delete(firstKey);

    const pts: [number, number][] = [[start.ax, start.ay]];
    let cx = start.bx;
    let cy = start.by;

    while (cx !== start.ax || cy !== start.ay) {
      pts.push([cx, cy]);
      const k = keyOf(cx, cy);
      const bucket = remaining.get(k);
      if (!bucket || bucket.length === 0) break; // malformed — bail
      const next = bucket.pop()!;
      if (bucket.length === 0) remaining.delete(k);
      cx = next.bx;
      cy = next.by;
    }

    const area = signedArea(pts);
    loops.push({ pts: simplifyColinear(pts), area });
  }

  return loops;
}

function signedArea(pts: [number, number][]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return s / 2;
}

function simplifyColinear(pts: [number, number][]): [number, number][] {
  if (pts.length < 3) return pts;
  const out: [number, number][] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [px, py] = pts[(i - 1 + n) % n];
    const [cx, cy] = pts[i];
    const [nx, ny] = pts[(i + 1) % n];
    const cross = (cx - px) * (ny - cy) - (cy - py) * (nx - cx);
    if (cross !== 0) out.push([cx, cy]);
  }
  return out.length >= 3 ? out : pts;
}

function pointInLoop(px: number, py: number, loop: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function loopToShape(
  outer: [number, number][],
  holes: [number, number][][],
  w: number,
  h: number,
  scale: number
): THREE.Shape {
  const shape = new THREE.Shape();
  // Center medal at origin; flip Y so up is +Y in three-space (pixel y grows downward).
  const cx = w / 2;
  const cy = h / 2;
  const project = (px: number, py: number): [number, number] => [
    (px - cx) * scale,
    -(py - cy) * scale,
  ];

  outer.forEach(([x, y], i) => {
    const [tx, ty] = project(x, y);
    if (i === 0) shape.moveTo(tx, ty);
    else shape.lineTo(tx, ty);
  });

  for (const hole of holes) {
    const path = new THREE.Path();
    hole.forEach(([x, y], i) => {
      const [tx, ty] = project(x, y);
      if (i === 0) path.moveTo(tx, ty);
      else path.lineTo(tx, ty);
    });
    shape.holes.push(path);
  }

  return shape;
}

export interface PixelsToLayersOptions {
  /** World-space size of one pixel (default 0.1). */
  scale?: number;
}

/**
 * Group RGBA pixels by colour, trace each colour's regions to merged contours,
 * and emit one THREE.Shape per outer ring (with holes).
 */
export function pixelsToLayers(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  opts: PixelsToLayersOptions = {}
): ColorLayerInput[] {
  const scale = opts.scale ?? 0.1;
  const masks = buildMaskByColor(pixels, width, height);
  const layers: ColorLayerInput[] = [];

  for (const [hex, mask] of masks) {
    const edges = collectBoundaryEdges(mask, width, height);
    if (edges.length === 0) continue;

    const loops = chainEdgesIntoLoops(edges);
    // Outer rings have positive area when traced CCW in pixel coords;
    // edge collection above produces CW outer / CCW holes due to y-down image space.
    // We classify by absolute area: outermost loops are those not contained by any other.
    const sorted = loops
      .filter((l) => l.pts.length >= 3)
      .sort((a, b) => Math.abs(b.area) - Math.abs(a.area));

    type Ring = { pts: [number, number][]; holes: [number, number][][] };
    const rings: Ring[] = [];

    for (const loop of sorted) {
      const sample = loop.pts[0];
      const parent = rings.find((r) => pointInLoop(sample[0], sample[1], r.pts));
      if (parent) {
        parent.holes.push(loop.pts);
      } else {
        rings.push({ pts: loop.pts, holes: [] });
      }
    }

    const shapes = rings.map((r) => loopToShape(r.pts, r.holes, width, height, scale));
    let pixelCount = 0;
    for (let i = 0; i < mask.length; i++) pixelCount += mask[i];
    layers.push({ hex, shapes, pixelCount });
  }

  // Largest layer first (likely background/base of medal).
  layers.sort((a, b) => b.pixelCount - a.pixelCount);
  return layers;
}
