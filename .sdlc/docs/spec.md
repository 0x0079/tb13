# SPEC

---

## 🗂️ 完整文件结构

```
spm3000/
├── main.go
├── app.go                          # Wails3 App 入口绑定
├── wails.json
├── backend/
│   ├── canvas/
│   │   └── canvas.go               # 画布数据结构 & 操作
│   ├── export/
│   │   ├── png.go                  # 单帧 PNG 导出
│   │   ├── gif.go                  # 动画 GIF 导出
│   │   └── svg.go                  # SVG 矩阵导出
│   ├── project/
│   │   └── project.go              # .json 项目读写
│   ├── palette/
│   │   └── palette.go              # 调色板 .hex/.pal 导入导出
│   └── lottie/
│       └── lottie.go               # Lottie JSON 生成
└── frontend/
    ├── index.html
    ├── vite.config.ts
    ├── tsconfig.json
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── types/
        │   ├── canvas.ts           # 画布核心类型
        │   ├── tools.ts            # 工具枚举 & 配置
        │   ├── animation.ts        # 帧/动画类型
        │   ├── palette.ts          # 调色板类型
        │   └── project.ts          # 项目文件类型
        ├── store/
        │   ├── canvasStore.ts      # 像素数据 & 历史栈
        │   ├── toolStore.ts        # 当前工具 & 笔刷
        │   ├── paletteStore.ts     # 颜色 & 调色板
        │   ├── animStore.ts        # 帧列表 & 播放状态
        │   └── uiStore.ts          # zoom/grid/UI状态
        ├── hooks/
        │   ├── useCanvasDraw.ts    # 绘图事件处理
        │   ├── useHistory.ts       # Undo/Redo
        │   ├── useSelection.ts     # 选区逻辑
        │   ├── useShortcuts.ts     # 全局快捷键
        │   └── useWails.ts         # Wails API 封装
        ├── components/
        │   ├── TopBar/
        │   │   ├── TopBar.tsx
        │   │   └── TopBar.module.css
        │   ├── Toolbar/
        │   │   ├── Toolbar.tsx
        │   │   ├── ToolButton.tsx
        │   │   └── Toolbar.module.css
        │   ├── Canvas/
        │   │   ├── CanvasView.tsx  # 主画布渲染
        │   │   ├── GridOverlay.tsx # 网格叠层
        │   │   ├── SelectionOverlay.tsx  # 选区虚线框
        │   │   ├── OnionSkin.tsx   # 洋葱皮叠加
        │   │   └── Canvas.module.css
        │   ├── Palette/
        │   │   ├── PalettePanel.tsx
        │   │   ├── ColorSwatch.tsx
        │   │   ├── ColorPreview.tsx
        │   │   ├── CustomColorPicker.tsx
        │   │   ├── BrushSize.tsx
        │   │   └── Palette.module.css
        │   ├── Timeline/
        │   │   ├── Timeline.tsx    # 帧序列时间轴
        │   │   ├── FrameThumb.tsx  # 帧缩略图
        │   │   ├── FrameControls.tsx
        │   │   ├── PlaybackBar.tsx
        │   │   └── Timeline.module.css
        │   └── StatusBar/
        │       ├── StatusBar.tsx
        │       └── StatusBar.module.css
        └── utils/
            ├── draw/
            │   ├── pen.ts          # 笔刷算法
            │   ├── fill.ts         # Flood Fill BFS
            │   ├── line.ts         # Bresenham 直线
            │   ├── rect.ts         # 矩形绘制
            │   ├── circ.ts         # Midpoint Circle
            │   └── erase.ts        # 橡皮擦
            ├── selection/
            │   ├── select.ts       # 矩形选区
            │   └── transform.ts    # 移动/复制选区
            ├── color.ts            # hex/rgb/rgba 转换
            └── pixelBuffer.ts      # 像素缓冲区操作
```

---

## 📦 数据模型

### TypeScript 类型

```typescript
// types/canvas.ts
export type RGBA = [number, number, number, number]  // [r,g,b,a] 0-255

export interface PixelBuffer {
  width: number                    // 32
  height: number                   // 32
  data: Uint8ClampedArray          // width * height * 4 (RGBA)
}

export interface CanvasState {
  buffer: PixelBuffer
  zoom: number                     // 1~16
  offsetX: number                  // 画布平移
  offsetY: number
  showGrid: boolean
}

// types/animation.ts
export interface Frame {
  id: string                       // uuid
  label: string                    // "Frame 1"
  buffer: PixelBuffer
  duration: number                 // ms，默认 83ms = 12fps
  visible: boolean
}

export interface AnimationState {
  frames: Frame[]
  activeFrameIndex: number
  isPlaying: boolean
  fps: number                      // 1~60
  onionSkinEnabled: boolean
  onionSkinOpacity: number         // 0~1
}

// types/tools.ts
export type ToolType =
  | 'pen' | 'erase' | 'fill'
  | 'line' | 'rect' | 'circ'
  | 'eyedropper' | 'select' | 'move'

export interface ToolState {
  activeTool: ToolType
  brushSize: 1 | 2 | 3
  primaryColor: RGBA
  secondaryColor: RGBA             // 右键绘制色
}

// types/palette.ts
export interface Palette {
  name: string
  colors: string[]                 // hex string array, e.g. "#D06458"
}

// types/project.ts
export interface SPMProject {
  version: string                  // "1.0"
  name: string
  canvasWidth: number
  canvasHeight: number
  palette: Palette
  frames: SerializedFrame[]
  createdAt: string
  updatedAt: string
}

export interface SerializedFrame {
  id: string
  label: string
  duration: number
  pixels: string                   // base64 encoded RGBA data
}
```

### Go 结构体

```go
// backend/project/project.go
type SPMProject struct {
    Version      string           `json:"version"`
    Name         string           `json:"name"`
    CanvasWidth  int              `json:"canvasWidth"`
    CanvasHeight int              `json:"canvasHeight"`
    Palette      Palette          `json:"palette"`
    Frames       []SerializedFrame `json:"frames"`
    CreatedAt    string           `json:"createdAt"`
    UpdatedAt    string           `json:"updatedAt"`
}

type SerializedFrame struct {
    ID       string `json:"id"`
    Label    string `json:"label"`
    Duration int    `json:"duration"`
    Pixels   string `json:"pixels"`   // base64 RGBA
}

type Palette struct {
    Name   string   `json:"name"`
    Colors []string `json:"colors"`
}
```

---

## 🔄 Zustand Store 设计

```
┌─────────────────────────────────────────────┐
│                  canvasStore                │
│  buffer (PixelBuffer)                       │
│  history: PixelBuffer[]  (undo stack)       │
│  future:  PixelBuffer[]  (redo stack)       │
│  pushHistory() / undo() / redo()            │
│  setPixel(x, y, rgba)                       │
│  getPixel(x, y) → rgba                      │
│  clearCanvas()                              │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│                  animStore                  │
│  frames: Frame[]                            │
│  activeFrameIndex: number                   │
│  isPlaying: boolean                         │
│  fps: number                                │
│  onionSkin: boolean                         │
│  addFrame() / deleteFrame() / dupFrame()    │
│  reorderFrame(from, to)                     │
│  setActiveFrame(index)                      │
│  syncActiveBuffer() ← canvasStore           │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│                  toolStore                  │
│  activeTool: ToolType                       │
│  brushSize: 1|2|3                           │
│  primaryColor: RGBA                         │
│  secondaryColor: RGBA                       │
│  setTool() / setBrush() / setColor()        │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│                 paletteStore                │
│  palettes: Palette[]                        │
│  activePaletteIndex: number                 │
│  recentColors: string[]  (最近8个)           │
│  addColor() / removeColor()                 │
│  importPalette() / exportPalette()          │
└─────────────────────────────────────────────┘

┌─────────────────────────────────────────────┐
│                   uiStore                   │
│  zoom: number (1~16)                        │
│  showGrid: boolean                          │
│  showOnionSkin: boolean                     │
│  canvasOffsetX/Y: number                    │
│  selection: Rect | null                     │
│  statusCoords: {x,y}                        │
└─────────────────────────────────────────────┘
```

---

## 🔌 Go ↔ React Wails3 绑定接口

```go
// app.go — 暴露给前端的所有方法

// 项目管理
func (a *App) NewProject(width, height int) SPMProject
func (a *App) SaveProject(project SPMProject, path string) error
func (a *App) OpenProject(path string) (SPMProject, error)
func (a *App) SaveProjectDialog(project SPMProject) (string, error)
func (a *App) OpenProjectDialog() (SPMProject, error)

// 导出
func (a *App) ExportPNG(pixels []byte, width, height int, path string) error
func (a *App) ExportPNGDialog(pixels []byte, width, height int) (string, error)
func (a *App) ExportGIF(frames []ExportFrame, width, height, fps int) error
func (a *App) ExportGIFDialog(frames []ExportFrame, width, height, fps int) (string, error)
func (a *App) ExportSVG(pixels []byte, width, height int) (string, error)
func (a *App) ExportLottie(frames []ExportFrame, width, height, fps int) (string, error)
func (a *App) ExportSpriteSheet(frames []ExportFrame, width, height int) error

// 调色板
func (a *App) ImportPalette(path string) (Palette, error)
func (a *App) ImportPaletteDialog() (Palette, error)
func (a *App) ExportPaletteDialog(palette Palette) (string, error)

// 系统
func (a *App) GetAppVersion() string
func (a *App) ShowAbout()
```

---

## 🎨 Canvas 渲染管线

```
鼠标事件 (onMouseDown/Move/Up)
        │
        ▼
useCanvasDraw.ts
  解析像素坐标 (screenX - offsetX) / zoom
        │
        ├─ pen/erase  → pixelBuffer.setPixel()
        ├─ fill       → floodFill(x, y, targetColor, fillColor)
        ├─ line       → bresenham(x0,y0, x1,y1) → setPixels[]
        ├─ rect       → rectPixels(x0,y0,x1,y1)
        ├─ circ       → midpointCircle(cx,cy,r)
        └─ select     → updateSelection(rect)
        │
        ▼
canvasStore.setPixel / batchSetPixels
        │
        ▼
    CanvasView.tsx
  useEffect → ctx.putImageData(buffer)
        │
        ├─ GridOverlay     (canvas 2 叠加)
        ├─ OnionSkin       (前后帧半透明)
        └─ SelectionOverlay (虚线 marching ants)
```

---

## 🗓️ 开发里程碑

| 阶段   | 内容                                       | 目标           |
| ------ | ------------------------------------------ | -------------- |
| **M1** | Wails3 项目初始化 + 基础布局 + Canvas 渲染 | 能看到像素网格 |
| **M2** | PEN / ERASE / FILL + 调色板 + Undo/Redo    | 基础可绘图     |
| **M3** | LINE / RECT / CIRC + BRUSH SIZE + 状态栏   | 工具完整       |
| **M4** | 动画帧系统 + Timeline + 洋葱皮 + 播放      | 动画可用       |
| **M5** | 选区工具 + 移动/复制选区                   | 增强功能       |
| **M6** | PNG/GIF/SVG/Lottie 导出 + 项目保存/加载    | Go 后端完整    |
| **M7** | 调色板导入导出 + 自定义色 + 精灵表导出     | 功能收尾       |
| **M8** | UI 打磨 + 快捷键 + 性能优化 + 打包         | 发布就绪       |

---
