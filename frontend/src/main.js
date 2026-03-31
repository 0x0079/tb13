import { Call } from "@wailsio/runtime";

const WIDTH = 32;
const HEIGHT = 32;

const DEFAULT_PALETTE = [
  "#f7f2ef", "#ecd9d4", "#d06458",
  "#efc6a4", "#d8af7e", "#b4874d",
  "#d6d7c8", "#9da77b", "#70906b",
  "#b7ccd0", "#9cb8d4", "#adb3d8"
];

const state = {
  pixels: new Uint8ClampedArray(WIDTH * HEIGHT * 4),
  projectName: "Untitled",
  tool: "pen",
  brushSize: 1,
  colorHex: "#d06458",
  color: hexToRgba("#d06458"),
  showGrid: true,
  drawing: false,
  dragStart: null,
  lastPoint: null,
  snapshot: null,
  history: [],
  future: [],
  hover: { x: null, y: null }
};

const canvas = document.getElementById("pixelCanvas");
const stage = document.getElementById("canvasStage");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const hiddenCanvas = document.createElement("canvas");
hiddenCanvas.width = WIDTH;
hiddenCanvas.height = HEIGHT;
const hiddenCtx = hiddenCanvas.getContext("2d");

const toolButtons = [...document.querySelectorAll(".toolbtn")];
const brushButtons = [...document.querySelectorAll(".brushbtn")];
const newBtn = document.getElementById("newBtn");
const openBtn = document.getElementById("openBtn");
const saveBtn = document.getElementById("saveBtn");
const gridBtn = document.getElementById("gridBtn");
const clearBtn = document.getElementById("clearBtn");
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const exportBtn = document.getElementById("exportBtn");
const customColor = document.getElementById("customColor");
const currentColorBtn = document.getElementById("currentColorBtn");
const hexLabel = document.getElementById("hexLabel");
const statusLeft = document.getElementById("statusLeft");
const paletteEl = document.getElementById("palette");

let pixelSize = 16;

setupPalette();
bindUi();
resizeCanvas();
render();

window.addEventListener("resize", resizeCanvas);

function bindUi() {
  newBtn.addEventListener("click", newProject);
  openBtn.addEventListener("click", openProject);
  saveBtn.addEventListener("click", saveProject);

  toolButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tool = btn.dataset.tool;
      toolButtons.forEach((item) => item.classList.toggle("is-active", item === btn));
      updateStatus();
    });
  });

  brushButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.brushSize = Number(btn.dataset.size);
      brushButtons.forEach((item) => item.classList.toggle("is-active", item === btn));
      updateStatus();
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
    render();
  });

  undoBtn.addEventListener("click", undo);
  redoBtn.addEventListener("click", redo);

  exportBtn.addEventListener("click", () => {
    exportPng();
  });

  customColor.addEventListener("input", (event) => {
    setColor(event.target.value);
  });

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

function setColor(hex) {
  state.colorHex = hex.toUpperCase();
  state.color = hexToRgba(state.colorHex);
  currentColorBtn.style.background = state.colorHex;
  hexLabel.textContent = state.colorHex;
  customColor.value = hex;
  updateStatus();
}

function onPointerDown(event) {
  const point = getPixelFromEvent(event);
  if (!point) {
    return;
  }

  if (state.tool === "fill") {
    pushHistory();
    floodFill(state.pixels, point.x, point.y, state.color);
    state.future.length = 0;
    render();
    return;
  }

  state.drawing = true;
  state.dragStart = point;
  state.lastPoint = point;
  state.snapshot = state.pixels.slice();
  pushHistory();
  state.future.length = 0;

  if (state.tool === "pen" || state.tool === "erase") {
    const color = state.tool === "erase" ? [0, 0, 0, 0] : state.color;
    drawBrush(state.pixels, point.x, point.y, color, state.brushSize);
  }

  render();
}

function onPointerMove(event) {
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

  if (state.tool === "pen" || state.tool === "erase") {
    const color = state.tool === "erase" ? [0, 0, 0, 0] : state.color;
    drawLinePixels(state.pixels, state.lastPoint.x, state.lastPoint.y, point.x, point.y, (x, y) => {
      drawBrush(state.pixels, x, y, color, state.brushSize);
    });
    state.lastPoint = point;
  }

  if (state.tool === "line" || state.tool === "rect" || state.tool === "circ") {
    state.pixels = state.snapshot.slice();

    if (state.tool === "line") {
      drawLinePixels(state.pixels, state.dragStart.x, state.dragStart.y, point.x, point.y, (x, y) => {
        drawBrush(state.pixels, x, y, state.color, state.brushSize);
      });
    }

    if (state.tool === "rect") {
      drawRectOutline(state.pixels, state.dragStart.x, state.dragStart.y, point.x, point.y, state.color, state.brushSize);
    }

    if (state.tool === "circ") {
      const radius = Math.round(Math.hypot(point.x - state.dragStart.x, point.y - state.dragStart.y));
      drawCircleOutline(state.pixels, state.dragStart.x, state.dragStart.y, radius, state.color, state.brushSize);
    }
  }

  render();
}

function onPointerUp() {
  if (!state.drawing) {
    return;
  }
  state.drawing = false;
  state.dragStart = null;
  state.lastPoint = null;
  state.snapshot = null;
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
  statusLeft.textContent = `X:${x} Y:${y} | ${state.tool.toUpperCase()} | ${state.colorHex}`;
}

function pushHistory() {
  state.history.push(state.pixels.slice());
  if (state.history.length > 80) {
    state.history.shift();
  }
}

function undo() {
  if (state.history.length === 0) {
    return;
  }
  state.future.push(state.pixels.slice());
  state.pixels = state.history.pop();
  render();
}

function redo() {
  if (state.future.length === 0) {
    return;
  }
  state.history.push(state.pixels.slice());
  state.pixels = state.future.pop();
  render();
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
  const image = new ImageData(state.pixels, WIDTH, HEIGHT);
  hiddenCtx.putImageData(image, 0, 0);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(hiddenCanvas, 0, 0, canvas.width, canvas.height);

  if (state.showGrid && pixelSize >= 8) {
    drawGrid();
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

async function exportPng() {
  try {
    const path = await Call.ByName("main.SPMService.ExportPNGDialog", Array.from(state.pixels), WIDTH, HEIGHT);
    if (path) {
      return;
    }
  } catch (error) {
    console.warn("backend export unavailable, fallback to browser download", error);
  }

  // Browser fallback for non-Wails environments.
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = WIDTH;
  exportCanvas.height = HEIGHT;
  const exportCtx = exportCanvas.getContext("2d");
  exportCtx.putImageData(new ImageData(state.pixels, WIDTH, HEIGHT), 0, 0);

  const link = document.createElement("a");
  link.download = `spm3000-${Date.now()}.png`;
  link.href = exportCanvas.toDataURL("image/png");
  link.click();
}

async function newProject() {
  state.pixels.fill(0);
  state.history.length = 0;
  state.future.length = 0;
  state.projectName = "Untitled";
  render();

  try {
    const result = await Call.ByName("main.SPMService.NewProject", WIDTH, HEIGHT);
    if (result && result.name) {
      state.projectName = result.name;
    }
  } catch (error) {
    console.warn("new project service not available", error);
  }
}

async function saveProject() {
  try {
    const payload = buildProjectPayload();
    await Call.ByName("main.SPMService.SaveProjectDialog", payload);
  } catch (error) {
    console.error("save project failed", error);
  }
}

async function openProject() {
  try {
    const project = await Call.ByName("main.SPMService.OpenProjectDialog");
    if (!project || !project.frames || project.frames.length === 0) {
      return;
    }
    const firstFrame = project.frames[0];
    const decoded = decodeBase64ToBytes(firstFrame.pixels);
    if (decoded.length !== WIDTH * HEIGHT * 4) {
      return;
    }

    state.projectName = project.name || "Untitled";
    state.pixels = decoded;
    state.history.length = 0;
    state.future.length = 0;
    render();
  } catch (error) {
    console.error("open project failed", error);
  }
}

function getPixelFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / pixelSize);
  const y = Math.floor((event.clientY - rect.top) / pixelSize);

  if (!inBounds(x, y)) {
    return null;
  }

  return { x, y };
}

function drawBrush(buffer, x, y, color, size) {
  const radius = Math.floor(size / 2);
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      setPixel(buffer, x + dx, y + dy, color);
    }
  }
}

function drawLinePixels(buffer, x0, y0, x1, y1, drawPoint) {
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

  return buffer;
}

function drawRectOutline(buffer, x0, y0, x1, y1, color, size) {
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

function drawCircleOutline(buffer, cx, cy, radius, color, size) {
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

function plotCirclePoints(buffer, cx, cy, x, y, color, size) {
  drawBrush(buffer, cx + x, cy + y, color, size);
  drawBrush(buffer, cx + y, cy + x, color, size);
  drawBrush(buffer, cx - y, cy + x, color, size);
  drawBrush(buffer, cx - x, cy + y, color, size);
  drawBrush(buffer, cx - x, cy - y, color, size);
  drawBrush(buffer, cx - y, cy - x, color, size);
  drawBrush(buffer, cx + y, cy - x, color, size);
  drawBrush(buffer, cx + x, cy - y, color, size);
}

function floodFill(buffer, startX, startY, fillColor) {
  const target = getPixel(buffer, startX, startY);
  if (sameColor(target, fillColor)) {
    return;
  }

  const queue = [[startX, startY]];
  const visited = new Uint8Array(WIDTH * HEIGHT);

  while (queue.length > 0) {
    const [x, y] = queue.shift();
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

function sameColor(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

function getPixel(buffer, x, y) {
  const offset = index(x, y);
  return [buffer[offset], buffer[offset + 1], buffer[offset + 2], buffer[offset + 3]];
}

function setPixel(buffer, x, y, color) {
  if (!inBounds(x, y)) {
    return;
  }

  const offset = index(x, y);
  buffer[offset] = color[0];
  buffer[offset + 1] = color[1];
  buffer[offset + 2] = color[2];
  buffer[offset + 3] = color[3];
}

function index(x, y) {
  return (y * WIDTH + x) * 4;
}

function inBounds(x, y) {
  return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
}

function hexToRgba(hex) {
  const sanitized = hex.replace("#", "");
  const r = Number.parseInt(sanitized.slice(0, 2), 16);
  const g = Number.parseInt(sanitized.slice(2, 4), 16);
  const b = Number.parseInt(sanitized.slice(4, 6), 16);
  return [r, g, b, 255];
}

function buildProjectPayload() {
  const now = new Date().toISOString();
  return {
    version: "1.0",
    name: state.projectName || "Untitled",
    canvasWidth: WIDTH,
    canvasHeight: HEIGHT,
    palette: {
      name: "default",
      colors: DEFAULT_PALETTE.map((color) => color.toUpperCase())
    },
    frames: [
      {
        id: "frame-1",
        label: "Frame 1",
        duration: 83,
        pixels: bytesToBase64(state.pixels)
      }
    ],
    createdAt: now,
    updatedAt: now
  };
}

function bytesToBase64(uint8Array) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < uint8Array.length; i += chunk) {
    const slice = uint8Array.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function decodeBase64ToBytes(input) {
  const binary = atob(input);
  const bytes = new Uint8ClampedArray(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
