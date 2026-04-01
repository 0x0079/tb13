package main

import (
	"encoding/base64"
	"encoding/hex"
	"fmt"
	"strings"
)

// AnimationPayload represents the JSON structure sent by AI agents.
type AnimationPayload struct {
	Palette map[string]string       `json:"palette"`  // color_name -> "#rrggbb"
	Sketch  string                  `json:"sketch"`   // informational ASCII preview (ignored)
	Frames  []AnimationFramePayload `json:"frames"`
	FPS     int                     `json:"fps"`
	Loop    bool                    `json:"loop"`
}

// AnimationFramePayload is a single frame in the agent payload.
// Base frame (base:true) has "pixels": [[row, col, "color_name"], ...]
// Delta frames have "add", "remove", "recolor" instead.
type AnimationFramePayload struct {
	Base    bool             `json:"base"`
	Pixels  [][3]interface{} `json:"pixels"`   // [[row, col, "color_name"], ...] — only in base frame
	Add     [][3]interface{} `json:"add"`      // [[row, col, "color_name"], ...]
	Remove  [][2]interface{} `json:"remove"`   // [[row, col], ...]
	Recolor [][3]interface{} `json:"recolor"`  // [[row, col, "new_color"], ...]
}

// ParsedFrame holds fully resolved RGBA pixel data for one frame.
type ParsedFrame struct {
	RGBA    []byte // width * height * 4
	Width   int
	Height  int
	FPS     int
	Loop    bool
	Palette []string // deduplicated hex colors in order
}

const defaultCanvasSize = 32

// ParseAnimation validates the payload and returns fully resolved RGBA frames.
// It also determines the canvas size by scanning all pixel coordinates.
func ParseAnimation(payload *AnimationPayload) (*ParsedFrame, []byte, error) {
	if len(payload.Frames) == 0 {
		return nil, nil, fmt.Errorf("no frames provided")
	}
	if len(payload.Palette) == 0 {
		return nil, nil, fmt.Errorf("palette is empty")
	}

	// Resolve palette: color_name -> [r, g, b, 255]
	resolved := make(map[string][4]byte)
	for name, hexColor := range payload.Palette {
		rgb, err := parseHex(hexColor)
		if err != nil {
			return nil, nil, fmt.Errorf("invalid color %q = %q: %w", name, hexColor, err)
		}
		resolved[name] = [4]byte{rgb[0], rgb[1], rgb[2], 255}
	}

	// Determine canvas size by scanning all coordinates
	canvasSize := defaultCanvasSize
	for _, frame := range payload.Frames {
		coords := frame.Pixels
		if len(coords) == 0 {
			coords = frame.Add
		}
		for _, p := range coords {
			row := toInt(p[0])
			col := toInt(p[1])
			if row+1 > canvasSize {
				canvasSize = row + 1
			}
			if col+1 > canvasSize {
				canvasSize = col + 1
			}
		}
	}

	w, h := canvasSize, canvasSize

	// Build deduplicated palette hex list (preserving insertion order from map)
	seen := make(map[string]bool)
	var paletteHex []string
	for name, hexColor := range payload.Palette {
		if !seen[hexColor] {
			seen[hexColor] = true
			paletteHex = append(paletteHex, hexColor)
		}
		_ = name // already resolved above
	}

	fps := payload.FPS
	if fps <= 0 {
		fps = 6
	}

	meta := &ParsedFrame{
		Width:   w,
		Height:  h,
		FPS:     fps,
		Loop:    payload.Loop,
		Palette: paletteHex,
	}

	// Process frames
	var frames [][]byte
	var pixels []byte

	for i, frame := range payload.Frames {
		if i == 0 && frame.Base {
			// Full frame: create new pixel buffer
			pixels = make([]byte, w*h*4)
			for _, p := range frame.Pixels {
				row := toInt(p[0])
				col := toInt(p[1])
				colorName, _ := p[2].(string)
				rgba, ok := resolved[colorName]
				if !ok {
					return nil, nil, fmt.Errorf("frame %d: unknown color %q", i, colorName)
				}
				if row < 0 || row >= h || col < 0 || col >= w {
					continue
				}
				offset := (row*w + col) * 4
				pixels[offset] = rgba[0]
				pixels[offset+1] = rgba[1]
				pixels[offset+2] = rgba[2]
				pixels[offset+3] = rgba[3]
			}
		} else {
			// Delta frame: copy previous and apply changes
			prev := make([]byte, len(pixels))
			copy(prev, pixels)
			pixels = prev

			for _, p := range frame.Add {
				row := toInt(p[0])
				col := toInt(p[1])
				colorName, _ := p[2].(string)
				rgba, ok := resolved[colorName]
				if !ok {
					return nil, nil, fmt.Errorf("frame %d (add): unknown color %q", i, colorName)
				}
				if row < 0 || row >= h || col < 0 || col >= w {
					continue
				}
				offset := (row*w + col) * 4
				pixels[offset] = rgba[0]
				pixels[offset+1] = rgba[1]
				pixels[offset+2] = rgba[2]
				pixels[offset+3] = rgba[3]
			}

			for _, p := range frame.Remove {
				row := toInt(p[0])
				col := toInt(p[1])
				if row < 0 || row >= h || col < 0 || col >= w {
					continue
				}
				offset := (row*w + col) * 4
				pixels[offset] = 0
				pixels[offset+1] = 0
				pixels[offset+2] = 0
				pixels[offset+3] = 0
			}

			for _, p := range frame.Recolor {
				row := toInt(p[0])
				col := toInt(p[1])
				colorName, _ := p[2].(string)
				rgba, ok := resolved[colorName]
				if !ok {
					return nil, nil, fmt.Errorf("frame %d (recolor): unknown color %q", i, colorName)
				}
				if row < 0 || row >= h || col < 0 || col >= w {
					continue
				}
				offset := (row*w + col) * 4
				pixels[offset] = rgba[0]
				pixels[offset+1] = rgba[1]
				pixels[offset+2] = rgba[2]
				pixels[offset+3] = rgba[3]
			}
		}

		frameCopy := make([]byte, len(pixels))
		copy(frameCopy, pixels)
		frames = append(frames, frameCopy)
	}

	// Encode frames to base64 for transport to frontend
	framesJSON, err := encodeFramesForFrontend(frames, w, h)
	if err != nil {
		return nil, nil, fmt.Errorf("encode frames: %w", err)
	}

	return meta, framesJSON, nil
}

// encodeFramesForFrontend converts RGBA frames to a JSON-serializable structure:
// [[base64_rgba, base64_rgba, ...], ...] — one base64 string per frame.
func encodeFramesForFrontend(frames [][]byte, w, h int) ([]byte, error) {
	type frameData struct {
		Pixels  string `json:"pixels"`  // base64-encoded RGBA
		Width   int    `json:"width"`
		Height  int    `json:"height"`
	}

	list := make([]frameData, len(frames))
	for i, f := range frames {
		list[i] = frameData{
			Pixels: base64.StdEncoding.EncodeToString(f),
			Width:  w,
			Height: h,
		}
	}

	// Simple JSON encoding
	var sb strings.Builder
	sb.WriteByte('[')
	for i, f := range list {
		if i > 0 {
			sb.WriteByte(',')
		}
		sb.WriteString(`{"pixels":"`)
		sb.WriteString(f.Pixels)
		sb.WriteString(`","width":`)
		fmt.Fprintf(&sb, "%d", f.Width)
		sb.WriteString(`,"height":`)
		fmt.Fprintf(&sb, "%d", f.Height)
		sb.WriteByte('}')
	}
	sb.WriteByte(']')

	return []byte(sb.String()), nil
}

func parseHex(hexColor string) ([3]byte, error) {
	h := strings.TrimPrefix(hexColor, "#")
	if len(h) == 3 {
		h = string(h[0]) + h[0:1] + string(h[1]) + h[1:2] + string(h[2]) + h[2:3]
	}
	b, err := hex.DecodeString(h)
	if err != nil || len(b) != 3 {
		return [3]byte{}, fmt.Errorf("invalid hex color: %q", hexColor)
	}
	return [3]byte{b[0], b[1], b[2]}, nil
}

func toInt(v interface{}) int {
	switch n := v.(type) {
	case float64:
		return int(n)
	case int:
		return n
	case int64:
		return int(n)
	default:
		return 0
	}
}
