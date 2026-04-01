# TB13

> WIP

A pixel matrix editor for creating pixel art and frame-by-frame animations, built with Wails3 + Go + React.

## Features

- **Pixel canvas** with configurable sizes (16x16, 32x32, 48x48, 64x64, 128x128)
- **Drawing tools**: Pen, Eraser, Fill, Line, Rectangle, Circle, Eyedropper, Select, Move
- **Frame animation**: Add, duplicate, delete, reorder frames with onion skinning
- **Playback**: Preview animation at adjustable FPS
- **Export**: PNG, GIF, SVG, Lottie, Sprite Sheet
- **Project files**: Save/load `.spm.json` project files
- **Palette system**: Built-in palette with import/export support (`.hex`)
- **Agent API**: HTTP server on port 3777 for external AI agents to control the editor

## Tech Stack

- **Backend**: Go + [Wails3](https://v3.wails.io/)
- **Frontend**: TypeScript + Vite + React
- **Runtime**: @wailsio/runtime for Go↔Frontend bindings

## Development

```bash
# Run in dev mode with hot-reload
wails3 dev

# Build for production
wails3 build
```

## Project Structure

```
├── main.go              # App entry point
├── tb13_service.go      # Core service (Go↔Frontend bindings)
├── agent_server.go      # HTTP API for external agents
├── backend/
│   ├── models/          # Data models (TB13Project, Frame, Palette)
│   ├── project/         # Project save/load
│   ├── export/          # Exporters (PNG, GIF, SVG, Lottie, Sprite Sheet)
│   └── palette/         # Palette import/export
├── frontend/
│   ├── src/main.ts      # Main UI logic
│   ├── index.html       # Shell markup
│   ├── public/style.css # Styles
│   └── bindings/        # Auto-generated TS bindings
└── build/               # Platform-specific build configs (macOS, iOS, Windows, Linux)
```

## Agent API

TB13 exposes an HTTP API on `http://127.0.0.1:3777` for programmatic control:

| Endpoint      | Method   | Description                                                      |
| ------------- | -------- | ---------------------------------------------------------------- |
| `/command`    | POST     | Execute a drawing command (resizeTo, drawPixel, floodFill, etc.) |
| `/screenshot` | GET/POST | Capture a PNG screenshot of the current canvas                   |
| `/status`     | GET      | Get current editor state (size, frames, FPS, tool, color)        |

Frontend API is available via `window.tb13` in the webview console.
