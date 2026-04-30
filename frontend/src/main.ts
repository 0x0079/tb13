import { Call, Events } from "@wailsio/runtime";

// ── Types ──

type RGBA = [number, number, number, number];

interface Point {
  x: number;
  y: number;
}

interface Selection {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface MoveState {
  anchor: Point;
  source: Uint8ClampedArray;
  rect: Rect;
}

interface Frame {
  id: string;
  label: string;
  duration: number;
  pixels: Uint8ClampedArray;
}

interface AppState {
  projectName: string;
  frames: Frame[];
  activeFrameIndex: number;
  pixels: Uint8ClampedArray;
  tool: string;
  brushSize: number;
  colorHex: string;
  color: RGBA;
  showGrid: boolean;
  onionSkin: boolean;
  isPlaying: boolean;
  fps: number;
  playbackTimer: ReturnType<typeof window.setInterval> | null;
  selection: Selection | null;
  moveState: MoveState | null;
  drawing: boolean;
  dragStart: Point | null;
  lastPoint: Point | null;
  snapshot: Uint8ClampedArray | null;
  history: Uint8ClampedArray[];
  future: Uint8ClampedArray[];
  hover: { x: number | null; y: number | null };
}

interface AgentCommand {
  id: string;
  command: string;
  args?: string | unknown[];
}

interface TB13Api {
  resizeTo: (w: number, h: number) => void;
  getSize: () => { width: number; height: number };
  drawPixel: (x: number, y: number, hex: string) => void;
  erasePixel: (x: number, y: number) => void;
  fillRect: (x0: number, y0: number, w: number, h: number, hex: string) => void;
  drawLine: (x0: number, y0: number, x1: number, y1: number, hex: string) => void;
  drawCircle: (cx: number, cy: number, radius: number, hex: string) => void;
  floodFill: (x: number, y: number, hex: string) => void;
  clear: () => void;
  render: () => void;
  undo: () => void;
  redo: () => void;
  addFrame: (label?: string) => number;
  duplicateFrame: (index?: number) => number;
  deleteFrame: (index?: number) => void;
  switchFrame: (index: number) => void;
  getCurrentFrame: () => number;
  getFrameCount: () => number;
  setFps: (fps: number) => void;
  play: () => void;
  stop: () => void;
  isPlaying: () => boolean;
  newProject: (w?: number, h?: number) => void;
  exportPng: () => Promise<void>;
  exportGif: () => Promise<void>;
  getPixels: () => (string | null)[][];
  drawPixels: (grid: (string | null)[][]) => void;
  setColor: (hex: string) => void;
  getColor: () => string;
  hexToRgba: (hex: string) => RGBA;
  rgbaToHex: (r: number, g: number, b: number) => string;
}

declare global {
  interface Window {
    tb13: TB13Api;
  }
}

// ── Constants & State ──

let WIDTH = 64;
let HEIGHT = 64;

const DEFAULT_PALETTE: string[] = [
  "#f7f2ef", "#ecd9d4", "#d06458",
  "#efc6a4", "#d8af7e", "#b4874d",
  "#d6d7c8", "#9da77b", "#70906b",
  "#b7ccd0", "#9cb8d4", "#adb3d8"
];

const state: AppState = {
  projectName: "Untitled",
  frames: [],
  activeFrameIndex: 0,
  pixels: new Uint8ClampedArray(WIDTH * HEIGHT * 4),
  tool: "pen",
  brushSize: 1,
  colorHex: "#d06458",
  color: hexToRgba("#d06458"),
  showGrid: true,
  onionSkin: true,
  isPlaying: false,
  fps: 12,
  playbackTimer: null,
  selection: null,
  moveState: null,
  drawing: false,
  dragStart: null,
  lastPoint: null,
  snapshot: null,
  history: [],
  future: [],
  hover: { x: null, y: null }
};

const canvas = document.getElementById("pixelCanvas") as HTMLCanvasElement;
const stage = document.getElementById("canvasStage")!;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;

const hiddenCanvas = document.createElement("canvas");
hiddenCanvas.width = WIDTH;
hiddenCanvas.height = HEIGHT;
const hiddenCtx = hiddenCanvas.getContext("2d")!;

const toolButtons = [...document.querySelectorAll<HTMLButtonElement>(".toolbtn")];
const brushButtons = [...document.querySelectorAll<HTMLButtonElement>(".brushbtn")];
const sizeButtons = [...document.querySelectorAll<HTMLButtonElement>(".sizebtn")];

const newBtn = document.getElementById("newBtn") as HTMLButtonElement;
const openBtn = document.getElementById("openBtn") as HTMLButtonElement;
const saveBtn = document.getElementById("saveBtn") as HTMLButtonElement;
const gridBtn = document.getElementById("gridBtn") as HTMLButtonElement;
const clearBtn = document.getElementById("clearBtn") as HTMLButtonElement;
const undoBtn = document.getElementById("undoBtn") as HTMLButtonElement;
const redoBtn = document.getElementById("redoBtn") as HTMLButtonElement;
const exportPngBtn = document.getElementById("exportPngBtn") as HTMLButtonElement;
const exportGifBtn = document.getElementById("exportGifBtn") as HTMLButtonElement;
const importSvgBtn = document.getElementById("importSvgBtn") as HTMLButtonElement;
const addFrameBtn = document.getElementById("addFrameBtn") as HTMLButtonElement;
const dupFrameBtn = document.getElementById("dupFrameBtn") as HTMLButtonElement;
const delFrameBtn = document.getElementById("delFrameBtn") as HTMLButtonElement;
const prevFrameBtn = document.getElementById("prevFrameBtn") as HTMLButtonElement;
const nextFrameBtn = document.getElementById("nextFrameBtn") as HTMLButtonElement;
const playBtn = document.getElementById("playBtn") as HTMLButtonElement;
const onionBtn = document.getElementById("onionBtn") as HTMLButtonElement;
const fpsInput = document.getElementById("fpsInput") as HTMLInputElement;
const frameStrip = document.getElementById("frameStrip")!;

const customColor = document.getElementById("customColor") as HTMLInputElement;
const currentColorBtn = document.getElementById("currentColorBtn") as HTMLButtonElement;
const hexLabel = document.getElementById("hexLabel")!;
const statusLeft = document.getElementById("statusLeft")!;
const statusMid = document.getElementById("statusMid")!;
const paletteEl = document.getElementById("palette")!;

let pixelSize = 16;
state.frames = [newFrame("frame-1", "Frame 1", state.fps)];

setupPalette();
bindUi();
loadFrame(0);
resizeCanvas();
renderFrameStrip();
render();

window.addEventListener("resize", resizeCanvas);

function bindUi() {
  newBtn.addEventListener("click", () => newProject());
  openBtn.addEventListener("click", openProject);
  saveBtn.addEventListener("click", saveProject);

  toolButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tool = btn.dataset.tool!;
      toolButtons.forEach((item) => item.classList.toggle("is-active", item === btn));
      updateStatus();
    });
  });

  brushButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.brushSize = Number(btn.dataset.size!);
      brushButtons.forEach((item) => item.classList.toggle("is-active", item === btn));
      updateStatus();
    });
  });

  sizeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const w = Number(btn.dataset.w!);
      const h = Number(btn.dataset.h!);
      sizeButtons.forEach((item) => item.classList.toggle("is-active", item === btn));
      resizeTo(w, h);
    });
  });

  gridBtn.addEventListener("click", () => {
    state.showGrid = !state.showGrid;
    gridBtn.classList.toggle("is-active", state.showGrid);
    render();
  });

  clearBtn.addEventListener("click", () => {
    pushHistory();
    state.pixels.fill(0);
    state.future.length = 0;
    persistActiveFrame();
    renderFrameStrip();
    render();
  });

  undoBtn.addEventListener("click", undo);
  redoBtn.addEventListener("click", redo);
  exportPngBtn.addEventListener("click", exportPng);
  exportGifBtn.addEventListener("click", exportGif);
  importSvgBtn.addEventListener("click", importImage);

  document.getElementById("open3dBtn")?.addEventListener("click", async () => {
    persistActiveFrame();
    const mod = await import("./3d/mount");
    mod.mountMedalStudio({
      pixels: state.pixels,
      width: WIDTH,
      height: HEIGHT,
      palette: DEFAULT_PALETTE,
    });
  });

  addFrameBtn.addEventListener("click", addFrame);
  dupFrameBtn.addEventListener("click", duplicateFrame);
  delFrameBtn.addEventListener("click", deleteFrame);
  prevFrameBtn.addEventListener("click", () => {
    stopPlayback();
    loadFrame(state.activeFrameIndex - 1);
  });
  nextFrameBtn.addEventListener("click", () => {
    stopPlayback();
    loadFrame(state.activeFrameIndex + 1);
  });
  playBtn.addEventListener("click", togglePlayback);
  onionBtn.addEventListener("click", () => {
    state.onionSkin = !state.onionSkin;
    onionBtn.classList.toggle("is-active", state.onionSkin);
    render();
  });

  fpsInput.addEventListener("input", () => {
    state.fps = Math.max(1, Math.min(60, Number(fpsInput.value) || 12));
    fpsInput.value = String(state.fps);
    state.frames.forEach((frame) => {
      frame.duration = Math.round(1000 / state.fps);
    });
    if (state.isPlaying) {
      stopPlayback();
      startPlayback();
    }
  });

  customColor.addEventListener("input", (event) => setColor((event.target as HTMLInputElement).value));

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointerleave", onPointerLeave);

  window.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) {
        redo();
      } else {
        undo();
      }
    }

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "y") {
      event.preventDefault();
      redo();
    }

    if (event.code === "Space") {
      event.preventDefault();
      togglePlayback();
    }
  });
}

function setupPalette() {
  paletteEl.innerHTML = "";
  DEFAULT_PALETTE.forEach((color) => {
    const button = document.createElement("button");
    button.className = "swatch";
    button.style.background = color;
    button.title = color;
    button.addEventListener("click", () => setColor(color));
    paletteEl.appendChild(button);
  });
}

function setColor(hex: string): void {
  state.colorHex = hex.toUpperCase();
  state.color = hexToRgba(state.colorHex);
  currentColorBtn.style.background = state.colorHex;
  hexLabel.textContent = state.colorHex;
  customColor.value = hex;
  updateStatus();
}

function onPointerDown(event: PointerEvent): void {
  if (state.isPlaying) {
    return;
  }

  const point = getPixelFromEvent(event);
  if (!point) {
    return;
  }

  if (state.tool === "fill") {
    pushHistory();
    floodFill(state.pixels, point.x, point.y, state.color);
    state.future.length = 0;
    persistActiveFrame();
    renderFrameStrip();
    render();
    return;
  }

  if (state.tool === "eyedropper") {
    const color = getPixel(state.pixels, point.x, point.y);
    if (color[3] > 0) {
      const hex = rgbaToHex(color[0], color[1], color[2]);
      setColor(hex);
    }
    return;
  }

  if (state.tool === "select") {
    state.drawing = true;
    state.dragStart = point;
    state.selection = { x1: point.x, y1: point.y, x2: point.x, y2: point.y };
    render();
    return;
  }

  if (state.tool === "move") {
    if (!state.selection || !pointInRect(point, normalizeRect(state.selection))) {
      return;
    }
    pushHistory();
    state.future.length = 0;
    state.drawing = true;
    state.moveState = {
      anchor: point,
      source: state.pixels.slice(),
      rect: normalizeRect(state.selection)
    };
    return;
  }

  state.drawing = true;
  state.dragStart = point;
  state.lastPoint = point;
  state.snapshot = state.pixels.slice();
  pushHistory();
  state.future.length = 0;

  if (state.tool === "pen" || state.tool === "erase") {
    const color: RGBA = state.tool === "erase" ? [0, 0, 0, 0] : state.color;
    drawBrush(state.pixels, point.x, point.y, color, state.brushSize);
  }

  persistActiveFrame();
  renderFrameStrip();
  render();
}

function onPointerMove(event: PointerEvent): void {
  const point = getPixelFromEvent(event);
  if (!point) {
    state.hover = { x: null, y: null };
    updateStatus();
    return;
  }

  state.hover = point;
  updateStatus();

  if (!state.drawing) {
    return;
  }

  if (state.tool === "select" && state.selection) {
    state.selection.x2 = point.x;
    state.selection.y2 = point.y;
    render();
    return;
  }

  if (state.tool === "move" && state.moveState) {
    const dx = point.x - state.moveState.anchor.x;
    const dy = point.y - state.moveState.anchor.y;
    state.pixels = moveSelectionPixels(state.moveState.source, state.moveState.rect, dx, dy);
    state.selection = {
      x1: state.moveState.rect.x + dx,
      y1: state.moveState.rect.y + dy,
      x2: state.moveState.rect.x + state.moveState.rect.w - 1 + dx,
      y2: state.moveState.rect.y + state.moveState.rect.h - 1 + dy
    };
    persistActiveFrame();
    renderFrameStrip();
    render();
    return;
  }

  if (state.tool === "pen" || state.tool === "erase") {
    const color: RGBA = state.tool === "erase" ? [0, 0, 0, 0] : state.color;
    drawLinePixels(state.pixels, state.lastPoint!.x, state.lastPoint!.y, point.x, point.y, (x, y) => {
      drawBrush(state.pixels, x, y, color, state.brushSize);
    });
    state.lastPoint = point;
  }

  if (state.tool === "line" || state.tool === "rect" || state.tool === "circ") {
    state.pixels = state.snapshot!.slice();

    if (state.tool === "line") {
      drawLinePixels(state.pixels, state.dragStart!.x, state.dragStart!.y, point.x, point.y, (x, y) => {
        drawBrush(state.pixels, x, y, state.color, state.brushSize);
      });
    }

    if (state.tool === "rect") {
      drawRectOutline(state.pixels, state.dragStart!.x, state.dragStart!.y, point.x, point.y, state.color, state.brushSize);
    }

    if (state.tool === "circ") {
      const radius = Math.round(Math.hypot(point.x - state.dragStart!.x, point.y - state.dragStart!.y));
      drawCircleOutline(state.pixels, state.dragStart!.x, state.dragStart!.y, radius, state.color, state.brushSize);
    }
  }

  persistActiveFrame();
  renderFrameStrip();
  render();
}

function onPointerUp() {
  if (!state.drawing) {
    return;
  }
  if (state.tool === "select" && state.selection) {
    const rect = normalizeRect(state.selection);
    if (rect.w <= 0 || rect.h <= 0) {
      state.selection = null;
    } else {
      state.selection = {
        x1: rect.x,
        y1: rect.y,
        x2: rect.x + rect.w - 1,
        y2: rect.y + rect.h - 1
      };
    }
  }
  state.drawing = false;
  state.dragStart = null;
  state.lastPoint = null;
  state.snapshot = null;
  state.moveState = null;
  persistActiveFrame();
  renderFrameStrip();
  render();
}

function onPointerLeave() {
  if (state.drawing) {
    onPointerUp();
  }
  state.hover = { x: null, y: null };
  updateStatus();
}

function updateStatus() {
  const x = state.hover.x ?? "--";
  const y = state.hover.y ?? "--";
  const frameText = `F${state.activeFrameIndex + 1}/${state.frames.length}`;
  statusLeft.textContent = `X:${x} Y:${y} | ${state.tool.toUpperCase()} | ${state.colorHex}`;
  statusMid.textContent = `${frameText} | ${WIDTH}x${HEIGHT} PX`;
}

function pushHistory() {
  state.history.push(state.pixels.slice());
  if (state.history.length > 100) {
    state.history.shift();
  }
}

function undo() {
  if (state.history.length === 0) {
    return;
  }
  state.future.push(state.pixels.slice());
  state.pixels = state.history.pop()!;
  persistActiveFrame();
  renderFrameStrip();
  render();
}

function redo() {
  if (state.future.length === 0) {
    return;
  }
  state.history.push(state.pixels.slice());
  state.pixels = state.future.pop()!;
  persistActiveFrame();
  renderFrameStrip();
  render();
}

function addFrame() {
  stopPlayback();
  persistActiveFrame();

  const newIndex = state.activeFrameIndex + 1;
  const frame = newFrame(`frame-${Date.now()}`, `Frame ${state.frames.length + 1}`);
  state.frames.splice(newIndex, 0, frame);
  loadFrame(newIndex);
  renderFrameStrip();
}

function duplicateFrame() {
  stopPlayback();
  persistActiveFrame();

  const current = state.frames[state.activeFrameIndex];
  const dup = {
    id: `frame-${Date.now()}`,
    label: `Frame ${state.frames.length + 1}`,
    duration: current.duration,
    pixels: current.pixels.slice()
  };
  const newIndex = state.activeFrameIndex + 1;
  state.frames.splice(newIndex, 0, dup);
  loadFrame(newIndex);
  renderFrameStrip();
}

function deleteFrame() {
  stopPlayback();
  if (state.frames.length <= 1) {
    return;
  }

  state.frames.splice(state.activeFrameIndex, 1);
  const target = Math.max(0, state.activeFrameIndex - 1);
  loadFrame(target);
  renderFrameStrip();
}

function renderFrameStrip() {
  frameStrip.innerHTML = "";

  state.frames.forEach((frame, index) => {
    const card = document.createElement("button");
    card.className = "frame-card";
    if (index === state.activeFrameIndex) {
      card.classList.add("is-active");
    }

    const thumb = document.createElement("canvas");
    thumb.className = "frame-thumb";
    thumb.width = WIDTH;
    thumb.height = HEIGHT;
    renderThumb(frame.pixels, thumb);

    const label = document.createElement("div");
    label.className = "frame-label";
    label.textContent = `F${index + 1}`;

    card.appendChild(thumb);
    card.appendChild(label);
    card.addEventListener("click", () => loadFrame(index));
    frameStrip.appendChild(card);
  });

  updateStatus();
}

function loadFrame(index: number): void {
  if (index < 0 || index >= state.frames.length) {
    return;
  }
  persistActiveFrame();
  state.activeFrameIndex = index;
  state.pixels = state.frames[index].pixels.slice();
  state.selection = null;
  state.history.length = 0;
  state.future.length = 0;
  renderFrameStrip();
  render();
}

function persistActiveFrame() {
  const current = state.frames[state.activeFrameIndex];
  if (!current) {
    return;
  }
  current.pixels = state.pixels.slice();
  current.duration = Math.round(1000 / state.fps);
}

function togglePlayback() {
  if (state.isPlaying) {
    stopPlayback();
  } else {
    startPlayback();
  }
}

function startPlayback() {
  if (state.isPlaying) {
    return;
  }
  persistActiveFrame();
  state.isPlaying = true;
  playBtn.textContent = "STOP";
  playBtn.classList.add("is-active");

  const interval = Math.max(40, Math.round(1000 / state.fps));
  state.playbackTimer = window.setInterval(() => {
    const next = (state.activeFrameIndex + 1) % state.frames.length;
    state.activeFrameIndex = next;
    state.pixels = state.frames[next].pixels.slice();
    renderFrameStrip();
    render();
  }, interval);
}

function stopPlayback() {
  if (!state.isPlaying) {
    return;
  }
  state.isPlaying = false;
  playBtn.textContent = "PLAY";
  playBtn.classList.remove("is-active");
  if (state.playbackTimer) {
    window.clearInterval(state.playbackTimer);
    state.playbackTimer = null;
  }
}

function resizeCanvas() {
  const stageRect = stage.getBoundingClientRect();
  const fit = Math.floor(Math.min(stageRect.width / WIDTH, stageRect.height / HEIGHT));
  pixelSize = Math.max(4, fit);

  canvas.width = WIDTH * pixelSize;
  canvas.height = HEIGHT * pixelSize;
  render();
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  if (state.onionSkin && state.frames.length > 1 && !state.isPlaying) {
    const prev = state.frames[state.activeFrameIndex - 1];
    const next = state.frames[state.activeFrameIndex + 1];
    if (prev) {
      drawLayer(prev.pixels, 0.16);
    }
    if (next) {
      drawLayer(next.pixels, 0.16);
    }
  }

  const image = new ImageData(state.pixels as Uint8ClampedArray<ArrayBuffer>, WIDTH, HEIGHT);
  hiddenCtx.putImageData(image, 0, 0);
  ctx.drawImage(hiddenCanvas, 0, 0, canvas.width, canvas.height);

  if (state.showGrid && pixelSize >= 8) {
    drawGrid();
  }

  drawSelectionOverlay();
}

function drawLayer(pixels: Uint8ClampedArray, alpha: number): void {
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const offset = (y * WIDTH + x) * 4;
      const a = pixels[offset + 3];
      if (a === 0) {
        continue;
      }
      const r = pixels[offset];
      const g = pixels[offset + 1];
      const b = pixels[offset + 2];
      const opacity = (a / 255) * alpha;
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${opacity})`;
      ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
    }
  }
}

function drawGrid() {
  ctx.save();
  ctx.strokeStyle = "rgba(130, 144, 160, 0.14)";
  ctx.lineWidth = 1;

  for (let x = 1; x < WIDTH; x += 1) {
    const px = x * pixelSize + 0.5;
    ctx.beginPath();
    ctx.moveTo(px, 0);
    ctx.lineTo(px, canvas.height);
    ctx.stroke();
  }

  for (let y = 1; y < HEIGHT; y += 1) {
    const py = y * pixelSize + 0.5;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(canvas.width, py);
    ctx.stroke();
  }

  ctx.restore();
}

function drawSelectionOverlay() {
  if (!state.selection) {
    return;
  }
  const rect = normalizeRect(state.selection);
  if (rect.w <= 0 || rect.h <= 0) {
    return;
  }

  ctx.save();
  ctx.setLineDash([4, 2]);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.strokeRect(rect.x * pixelSize + 0.5, rect.y * pixelSize + 0.5, rect.w * pixelSize, rect.h * pixelSize);
  ctx.restore();
}

async function exportPng() {
  persistActiveFrame();
  try {
    const path = await Call.ByName("main.TB13Service.ExportPNGDialog", Array.from(state.pixels), WIDTH, HEIGHT);
    if (path) {
      return;
    }
  } catch (error) {
    console.warn("backend export unavailable, fallback to browser download", error);
  }

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = WIDTH;
  exportCanvas.height = HEIGHT;
  const exportCtx = exportCanvas.getContext("2d")!;
  exportCtx.putImageData(new ImageData(state.pixels as Uint8ClampedArray<ArrayBuffer>, WIDTH, HEIGHT), 0, 0);

  const link = document.createElement("a");
  link.download = `tb13-${Date.now()}.png`;
  link.href = exportCanvas.toDataURL("image/png");
  link.click();
}

async function exportGif() {
  persistActiveFrame();
  const payload = state.frames.map((frame) => ({
    label: frame.label,
    duration: frame.duration,
    pixels: Array.from(frame.pixels)
  }));

  try {
    await Call.ByName("main.TB13Service.ExportGIFDialog", payload, WIDTH, HEIGHT, state.fps);
  } catch (error) {
    console.error("export gif failed", error);
  }
}

async function importImage() {
  stopPlayback();

  let result: { width: number; height: number; frames: { pixels: number[]; duration: number; label: string }[] };
  try {
    result = await Call.ByName("main.TB13Service.ImportImageDialog");
  } catch (error) {
    console.error("import image failed", error);
    return;
  }

  if (!result || !result.frames || result.frames.length === 0) return;

  const srcW = result.width;
  const srcH = result.height;

  state.frames = result.frames.map((f, i) => ({
    id: `frame-${Date.now()}-${i}`,
    label: f.label || `Frame ${i + 1}`,
    duration: f.duration || Math.round(1000 / state.fps),
    pixels: downsampleToGrid(new Uint8ClampedArray(f.pixels), srcW, srcH)
  }));
  state.activeFrameIndex = 0;
  state.pixels = state.frames[0].pixels.slice();
  state.selection = null;
  state.history.length = 0;
  state.future.length = 0;

  resizeCanvas();
  renderFrameStrip();
  render();
  updateCanvasInfo();
}

function downsampleToGrid(rgbaData: Uint8ClampedArray, srcW: number, srcH: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const cellW = srcW / WIDTH;
  const cellH = srcH / HEIGHT;

  for (let gy = 0; gy < HEIGHT; gy++) {
    for (let gx = 0; gx < WIDTH; gx++) {
      const startX = Math.floor(gx * cellW);
      const endX = Math.floor((gx + 1) * cellW);
      const startY = Math.floor(gy * cellH);
      const endY = Math.floor((gy + 1) * cellH);

      let rSum = 0, gSum = 0, bSum = 0, aSum = 0, count = 0;

      for (let sy = startY; sy < endY; sy++) {
        for (let sx = startX; sx < endX; sx++) {
          const off = (sy * srcW + sx) * 4;
          rSum += rgbaData[off];
          gSum += rgbaData[off + 1];
          bSum += rgbaData[off + 2];
          aSum += rgbaData[off + 3];
          count++;
        }
      }

      const dstOff = (gy * WIDTH + gx) * 4;
      if (count > 0) {
        out[dstOff] = Math.round(rSum / count);
        out[dstOff + 1] = Math.round(gSum / count);
        out[dstOff + 2] = Math.round(bSum / count);
        out[dstOff + 3] = Math.round(aSum / count);
      }
    }
  }

  return out;
}

function resizeTo(newWidth: number, newHeight: number): void {
  if (newWidth === WIDTH && newHeight === HEIGHT) {
    return;
  }
  WIDTH = newWidth;
  HEIGHT = newHeight;
  hiddenCanvas.width = WIDTH;
  hiddenCanvas.height = HEIGHT;
  state.frames = [newFrame("frame-1", "Frame 1", state.fps)];
  state.activeFrameIndex = 0;
  state.pixels = state.frames[0].pixels.slice();
  state.selection = null;
  state.history.length = 0;
  state.future.length = 0;
  resizeCanvas();
  renderFrameStrip();
  render();
  updateCanvasInfo();
}

function updateCanvasInfo() {
  const header = document.querySelector(".canvas-header span");
  if (header) {
    header.textContent = `LCD ${WIDTH}*${HEIGHT} ACTIVE MATRIX`;
  }
}

async function newProject(width?: number, height?: number): Promise<void> {
  stopPlayback();
  if (width && height) {
    resizeTo(width, height);
  }
  state.frames = [newFrame("frame-1", "Frame 1", state.fps)];
  state.activeFrameIndex = 0;
  state.pixels = state.frames[0].pixels.slice();
  state.selection = null;
  state.history.length = 0;
  state.future.length = 0;
  state.projectName = "Untitled";
  resizeCanvas();
  renderFrameStrip();
  render();
  updateCanvasInfo();

  try {
    const result = await Call.ByName("main.TB13Service.NewProject", WIDTH, HEIGHT);
    if (result && result.name) {
      state.projectName = result.name;
    }
  } catch (error) {
    console.warn("new project service not available", error);
  }
}

async function saveProject() {
  persistActiveFrame();
  try {
    const payload = buildProjectPayload();
    await Call.ByName("main.TB13Service.SaveProjectDialog", payload);
  } catch (error) {
    console.error("save project failed", error);
  }
}

async function openProject() {
  stopPlayback();
  try {
    const project = await Call.ByName("main.TB13Service.OpenProjectDialog");
    if (!project || !project.frames || project.frames.length === 0) {
      return;
    }

    const projWidth = project.canvasWidth || 64;
    const projHeight = project.canvasHeight || 64;

    const importedFrames = [];
    for (let i = 0; i < project.frames.length; i += 1) {
      const item = project.frames[i];
      const decoded = decodeBase64ToBytes(item.pixels);
      if (decoded.length !== projWidth * projHeight * 4) {
        continue;
      }
      importedFrames.push({
        id: item.id || `frame-${Date.now()}-${i}`,
        label: item.label || `Frame ${i + 1}`,
        duration: item.duration || Math.round(1000 / state.fps),
        pixels: decoded
      });
    }

    if (importedFrames.length === 0) {
      return;
    }

    WIDTH = projWidth;
    HEIGHT = projHeight;
    hiddenCanvas.width = WIDTH;
    hiddenCanvas.height = HEIGHT;

    state.projectName = project.name || "Untitled";
    state.frames = importedFrames;
    state.activeFrameIndex = 0;
    state.pixels = state.frames[0].pixels.slice();
    state.selection = null;
    state.history.length = 0;
    state.future.length = 0;

    sizeButtons.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.w!) === WIDTH && Number(btn.dataset.h!) === HEIGHT);
    });

    resizeCanvas();
    renderFrameStrip();
    render();
    updateCanvasInfo();
  } catch (error) {
    console.error("open project failed", error);
  }
}

function getPixelFromEvent(event: PointerEvent): Point | null {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / pixelSize);
  const y = Math.floor((event.clientY - rect.top) / pixelSize);

  if (!inBounds(x, y)) {
    return null;
  }

  return { x, y };
}

function drawBrush(buffer: Uint8ClampedArray, x: number, y: number, color: RGBA, size: number): void {
  const radius = Math.floor(size / 2);
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      setPixel(buffer, x + dx, y + dy, color);
    }
  }
}

function drawLinePixels(buffer: Uint8ClampedArray, x0: number, y0: number, x1: number, y1: number, drawPoint: (x: number, y: number) => void): void {
  let sx = x0;
  let sy = y0;

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const stepX = x0 < x1 ? 1 : -1;
  const stepY = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (true) {
    drawPoint(sx, sy);
    if (sx === x1 && sy === y1) {
      break;
    }
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      sx += stepX;
    }
    if (e2 < dx) {
      err += dx;
      sy += stepY;
    }
  }
}

function drawRectOutline(buffer: Uint8ClampedArray, x0: number, y0: number, x1: number, y1: number, color: RGBA, size: number): void {
  const left = Math.min(x0, x1);
  const right = Math.max(x0, x1);
  const top = Math.min(y0, y1);
  const bottom = Math.max(y0, y1);

  for (let x = left; x <= right; x += 1) {
    drawBrush(buffer, x, top, color, size);
    drawBrush(buffer, x, bottom, color, size);
  }

  for (let y = top; y <= bottom; y += 1) {
    drawBrush(buffer, left, y, color, size);
    drawBrush(buffer, right, y, color, size);
  }
}

function drawCircleOutline(buffer: Uint8ClampedArray, cx: number, cy: number, radius: number, color: RGBA, size: number): void {
  if (radius < 0) {
    return;
  }

  let x = radius;
  let y = 0;
  let err = 1 - x;

  while (x >= y) {
    plotCirclePoints(buffer, cx, cy, x, y, color, size);
    y += 1;
    if (err < 0) {
      err += 2 * y + 1;
    } else {
      x -= 1;
      err += 2 * (y - x) + 1;
    }
  }
}

function plotCirclePoints(buffer: Uint8ClampedArray, cx: number, cy: number, x: number, y: number, color: RGBA, size: number): void {
  drawBrush(buffer, cx + x, cy + y, color, size);
  drawBrush(buffer, cx + y, cy + x, color, size);
  drawBrush(buffer, cx - y, cy + x, color, size);
  drawBrush(buffer, cx - x, cy + y, color, size);
  drawBrush(buffer, cx - x, cy - y, color, size);
  drawBrush(buffer, cx - y, cy - x, color, size);
  drawBrush(buffer, cx + y, cy - x, color, size);
  drawBrush(buffer, cx + x, cy - y, color, size);
}

function floodFill(buffer: Uint8ClampedArray, startX: number, startY: number, fillColor: RGBA): void {
  const target = getPixel(buffer, startX, startY);
  if (sameColor(target, fillColor)) {
    return;
  }

  const queue = [[startX, startY]];
  const visited = new Uint8Array(WIDTH * HEIGHT);

  while (queue.length > 0) {
    const pair = queue.shift()!;
    const x = pair[0];
    const y = pair[1];
    if (!inBounds(x, y)) {
      continue;
    }

    const key = y * WIDTH + x;
    if (visited[key]) {
      continue;
    }
    visited[key] = 1;

    const current = getPixel(buffer, x, y);
    if (!sameColor(current, target)) {
      continue;
    }

    setPixel(buffer, x, y, fillColor);
    queue.push([x + 1, y]);
    queue.push([x - 1, y]);
    queue.push([x, y + 1]);
    queue.push([x, y - 1]);
  }
}

function sameColor(a: RGBA, b: RGBA): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function getPixel(buffer: Uint8ClampedArray, x: number, y: number): RGBA {
  const offset = index(x, y);
  return [buffer[offset], buffer[offset + 1], buffer[offset + 2], buffer[offset + 3]];
}

function setPixel(buffer: Uint8ClampedArray, x: number, y: number, color: RGBA): void {
  if (!inBounds(x, y)) {
    return;
  }

  const offset = index(x, y);
  buffer[offset] = color[0];
  buffer[offset + 1] = color[1];
  buffer[offset + 2] = color[2];
  buffer[offset + 3] = color[3];
}

function index(x: number, y: number): number {
  return (y * WIDTH + x) * 4;
}

function inBounds(x: number, y: number): boolean {
  return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
}

function hexToRgba(hex: string): RGBA {
  const sanitized = hex.replace("#", "");
  const r = Number.parseInt(sanitized.slice(0, 2), 16);
  const g = Number.parseInt(sanitized.slice(2, 4), 16);
  const b = Number.parseInt(sanitized.slice(4, 6), 16);
  return [r, g, b, 255];
}

function rgbaToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function toHex(v: number): string {
  return v.toString(16).padStart(2, "0").toUpperCase();
}

function normalizeRect(selection: Selection): Rect {
  const x = Math.min(selection.x1, selection.x2);
  const y = Math.min(selection.y1, selection.y2);
  const x2 = Math.max(selection.x1, selection.x2);
  const y2 = Math.max(selection.y1, selection.y2);
  return { x, y, w: x2 - x + 1, h: y2 - y + 1 };
}

function pointInRect(point: Point, rect: Rect): boolean {
  return point.x >= rect.x && point.x < rect.x + rect.w && point.y >= rect.y && point.y < rect.y + rect.h;
}

function moveSelectionPixels(sourcePixels: Uint8ClampedArray, rect: Rect, dx: number, dy: number): Uint8ClampedArray {
  const out = sourcePixels.slice();

  for (let y = 0; y < rect.h; y += 1) {
    for (let x = 0; x < rect.w; x += 1) {
      const sx = rect.x + x;
      const sy = rect.y + y;
      if (!inBounds(sx, sy)) {
        continue;
      }
      const off = index(sx, sy);
      out[off] = 0;
      out[off + 1] = 0;
      out[off + 2] = 0;
      out[off + 3] = 0;
    }
  }

  for (let y = 0; y < rect.h; y += 1) {
    for (let x = 0; x < rect.w; x += 1) {
      const sx = rect.x + x;
      const sy = rect.y + y;
      const tx = sx + dx;
      const ty = sy + dy;
      if (!inBounds(sx, sy) || !inBounds(tx, ty)) {
        continue;
      }
      const srcOff = index(sx, sy);
      const dstOff = index(tx, ty);
      out[dstOff] = sourcePixels[srcOff];
      out[dstOff + 1] = sourcePixels[srcOff + 1];
      out[dstOff + 2] = sourcePixels[srcOff + 2];
      out[dstOff + 3] = sourcePixels[srcOff + 3];
    }
  }

  return out;
}

function buildProjectPayload() {
  const now = new Date().toISOString();
  const frames = state.frames.map((frame, index) => ({
    id: frame.id,
    label: frame.label || `Frame ${index + 1}`,
    duration: frame.duration,
    pixels: bytesToBase64(frame.pixels)
  }));

  return {
    version: "1.0",
    name: state.projectName || "Untitled",
    canvasWidth: WIDTH,
    canvasHeight: HEIGHT,
    palette: {
      name: "default",
      colors: DEFAULT_PALETTE.map((color) => color.toUpperCase())
    },
    frames,
    createdAt: now,
    updatedAt: now
  };
}

function bytesToBase64(uint8Array: Uint8ClampedArray): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < uint8Array.length; i += chunk) {
    const slice = uint8Array.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function decodeBase64ToBytes(input: string): Uint8ClampedArray {
  const binary = atob(input);
  const bytes = new Uint8ClampedArray(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function newFrame(id: string, label: string, fps: number = 12): Frame {
  return {
    id,
    label,
    duration: Math.round(1000 / fps),
    pixels: new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  };
}

function renderThumb(pixels: Uint8ClampedArray, thumbCanvas: HTMLCanvasElement): void {
  const tctx = thumbCanvas.getContext("2d")!;
  tctx.imageSmoothingEnabled = false;
  const temp = document.createElement("canvas");
  temp.width = WIDTH;
  temp.height = HEIGHT;
  temp.getContext("2d")!.putImageData(new ImageData(pixels as Uint8ClampedArray<ArrayBuffer>, WIDTH, HEIGHT), 0, 0);
  tctx.clearRect(0, 0, thumbCanvas.width, thumbCanvas.height);
  tctx.drawImage(temp, 0, 0, thumbCanvas.width, thumbCanvas.height);
}

// ── Agent API: window.tb13 ──
window.tb13 = {
  resizeTo(w, h) {
    resizeTo(w, h);
  },

  getSize() {
    return { width: WIDTH, height: HEIGHT };
  },

  drawPixel(x, y, hex) {
    if (!inBounds(x, y)) return;
    const rgba = hexToRgba(hex);
    const off = index(x, y);
    state.pixels[off] = rgba[0];
    state.pixels[off + 1] = rgba[1];
    state.pixels[off + 2] = rgba[2];
    state.pixels[off + 3] = rgba[3];
  },

  erasePixel(x, y) {
    if (!inBounds(x, y)) return;
    const off = index(x, y);
    state.pixels[off] = 0;
    state.pixels[off + 1] = 0;
    state.pixels[off + 2] = 0;
    state.pixels[off + 3] = 0;
  },

  fillRect(x0, y0, w, h, hex) {
    const rgba = hexToRgba(hex);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        setPixel(state.pixels, x0 + dx, y0 + dy, rgba);
      }
    }
  },

  drawLine(x0, y0, x1, y1, hex) {
    const rgba = hexToRgba(hex);
    drawLinePixels(state.pixels, x0, y0, x1, y1, (x, y) => {
      setPixel(state.pixels, x, y, rgba);
    });
  },

  drawCircle(cx, cy, radius, hex) {
    const rgba = hexToRgba(hex);
    drawCircleOutline(state.pixels, cx, cy, radius, rgba, 1);
  },

  floodFill(x, y, hex) {
    const rgba = hexToRgba(hex);
    floodFill(state.pixels, x, y, rgba);
  },

  clear() {
    state.pixels.fill(0);
  },

  render() {
    persistActiveFrame();
    renderFrameStrip();
    render();
  },

  undo() {
    undo();
  },

  redo() {
    redo();
  },

  addFrame(label) {
    persistActiveFrame();
    const frame = newFrame(`frame-${Date.now()}`, label || `Frame ${state.frames.length + 1}`, state.fps);
    state.frames.push(frame);
    loadFrame(state.frames.length - 1);
    return state.frames.length - 1;
  },

  duplicateFrame(index) {
    const idx = index ?? state.activeFrameIndex;
    persistActiveFrame();
    const current = state.frames[idx];
    const dup = {
      id: `frame-${Date.now()}`,
      label: `${current.label} copy`,
      duration: current.duration,
      pixels: current.pixels.slice()
    };
    state.frames.splice(idx + 1, 0, dup);
    loadFrame(idx + 1);
    return idx + 1;
  },

  deleteFrame(index) {
    const idx = index ?? state.activeFrameIndex;
    if (state.frames.length <= 1) return;
    state.frames.splice(idx, 1);
    const target = Math.max(0, idx - 1);
    loadFrame(target);
  },

  switchFrame(index) {
    if (index >= 0 && index < state.frames.length) {
      loadFrame(index);
    }
  },

  getCurrentFrame() {
    return state.activeFrameIndex;
  },

  getFrameCount() {
    return state.frames.length;
  },

  setFps(fps) {
    state.fps = Math.max(1, Math.min(60, Number(fps) || 12));
    fpsInput.value = String(state.fps);
    state.frames.forEach((frame) => {
      frame.duration = Math.round(1000 / state.fps);
    });
  },

  play() {
    if (!state.isPlaying) startPlayback();
  },

  stop() {
    if (state.isPlaying) stopPlayback();
  },

  isPlaying() {
    return state.isPlaying;
  },

  newProject(w, h) {
    newProject(w, h);
  },

  exportPng() {
    return exportPng();
  },

  exportGif() {
    return exportGif();
  },

  // Get raw pixel data as a 2D array of hex strings (for reading what's on canvas)
  getPixels() {
    const result = [];
    for (let y = 0; y < HEIGHT; y++) {
      const row = [];
      for (let x = 0; x < WIDTH; x++) {
        const off = (y * WIDTH + x) * 4;
        const a = state.pixels[off + 3];
        if (a === 0) {
          row.push(null);
        } else {
          row.push(rgbaToHex(state.pixels[off], state.pixels[off + 1], state.pixels[off + 2]));
        }
      }
      result.push(row);
    }
    return result;
  },

  // Draw from a 2D array of hex strings (null = transparent)
  drawPixels(grid) {
    for (let y = 0; y < HEIGHT && y < grid.length; y++) {
      for (let x = 0; x < WIDTH && x < grid[y].length; x++) {
        if (grid[y][x] === null) {
          this.erasePixel(x, y);
        } else {
          this.drawPixel(x, y, grid[y][x]!);
        }
      }
    }
  },

  setColor(hex) {
    setColor(hex);
  },

  getColor() {
    return state.colorHex;
  },

  hexToRgba(hex) {
    return hexToRgba(hex);
  },

  rgbaToHex(r, g, b) {
    return rgbaToHex(r, g, b);
  }
};

// ── Agent Event Bridge: receive commands from Go HTTP server ──
Events.On("agent:command", (event) => {
  const { id, command, args } = event.data as AgentCommand;
  try {
    const params = Array.isArray(args) ? args : args ? JSON.parse(args as string) : [];
    const api = window.tb13;

    const fn = (api as unknown as Record<string, unknown>)[command];
    if (typeof fn !== "function") {
      Call.ByName("main.TB13Service.AgentResponse", id, false, "", `unknown command: ${command}`);
      return;
    }

    const result = (fn as (...a: unknown[]) => unknown)(...params);

    // For async results (Promise), wait and respond
    if (result instanceof Promise) {
      result
        .then(() => {
          Call.ByName("main.TB13Service.AgentResponse", id, true, `ok: ${command}`, "");
        })
        .catch((err) => {
          Call.ByName("main.TB13Service.AgentResponse", id, false, "", String(err));
        });
      return;
    }

    // Sync result
    const resultStr = result !== undefined ? JSON.stringify(result) : `ok: ${command}`;
    Call.ByName("main.TB13Service.AgentResponse", id, true, resultStr, "");
  } catch (err) {
    Call.ByName("main.TB13Service.AgentResponse", id, false, "", String(err instanceof Error ? err.message : err));
  }
});

Events.On("agent:load-animation", (event) => {
  const data = event.data as {
    id: string;
    width: number;
    height: number;
    fps: number;
    loop: boolean;
    palette: string[];
    frames: { pixels: string; width: number; height: number }[];
  };
  try {
    stopPlayback();

    // Resize canvas to match animation dimensions
    if (data.width !== WIDTH || data.height !== HEIGHT) {
      resizeTo(data.width, data.height);
    }

    // Set FPS
    state.fps = Math.max(1, Math.min(60, data.fps || 6));
    fpsInput.value = String(state.fps);

    // Clear existing frames and create new ones from the payload
    state.frames = [];
    state.history.length = 0;
    state.future.length = 0;

    for (let i = 0; i < data.frames.length; i++) {
      const frameData = data.frames[i];
      const binary = atob(frameData.pixels);
      const pixels = new Uint8ClampedArray(binary.length);
      for (let j = 0; j < binary.length; j++) {
        pixels[j] = binary.charCodeAt(j);
      }
      state.frames.push({
        id: `frame-${i + 1}`,
        label: `Frame ${i + 1}`,
        duration: Math.round(1000 / state.fps),
        pixels,
      });
    }

    // Load first frame
    state.activeFrameIndex = 0;
    state.pixels = state.frames[0].pixels.slice();

    // Update palette UI
    if (data.palette && data.palette.length > 0) {
      DEFAULT_PALETTE.length = 0;
      data.palette.forEach((c) => DEFAULT_PALETTE.push(c.toUpperCase()));
      setupPalette();
      setColor(DEFAULT_PALETTE[0]);
    }

    resizeCanvas();
    renderFrameStrip();
    render();

    Call.ByName("main.TB13Service.AgentResponse", data.id, true, `loaded ${data.frames.length} frames`, "");
  } catch (err) {
    Call.ByName("main.TB13Service.AgentResponse", data.id, false, "", String(err instanceof Error ? err.message : err));
  }
});

Events.On("agent:screenshot-request", (event) => {
  const { id } = event.data as AgentCommand;
  try {
    // Render a clean PNG of the current canvas (no grid, no selection)
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = WIDTH;
    exportCanvas.height = HEIGHT;
    const exportCtx = exportCanvas.getContext("2d")!;
    exportCtx.imageSmoothingEnabled = false;
    exportCtx.putImageData(new ImageData(state.pixels as Uint8ClampedArray<ArrayBuffer>, WIDTH, HEIGHT), 0, 0);

    const dataUrl = exportCanvas.toDataURL("image/png");
    const base64 = dataUrl.split(",")[1]!;

    Call.ByName("main.TB13Service.AgentResponse", id, true, base64, String(state.frames.length));
  } catch (err) {
    Call.ByName("main.TB13Service.AgentResponse", id, false, "", String(err instanceof Error ? err.message : err));
  }
});

Events.On("agent:status-request", (event) => {
  const { id } = event.data as AgentCommand;
  const status = {
    width: WIDTH,
    height: HEIGHT,
    frameCount: state.frames.length,
    currentFrame: state.activeFrameIndex,
    fps: state.fps,
    tool: state.tool,
    color: state.colorHex,
    projectName: state.projectName,
    isPlaying: state.isPlaying,
  };
  Call.ByName("main.TB13Service.AgentResponse", id, true, JSON.stringify(status), "");
});
