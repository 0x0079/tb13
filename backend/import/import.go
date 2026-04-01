package importimg

import (
	"bytes"
	"context"
	"fmt"
	"image"
	"image/draw"
	"image/gif"
	"image/png"
	_ "image/jpeg"
	"strings"

	"github.com/gen2brain/webp"
	"github.com/kettek/apng"
	"github.com/kanrichan/resvg-go"
	_ "golang.org/x/image/bmp"
)

type DecodedFrame struct {
	Pixels   []byte `json:"pixels"`
	Width    int    `json:"width"`
	Height   int    `json:"height"`
	Duration int    `json:"duration"`
	Label    string `json:"label"`
}

type ImportResult struct {
	Width  int            `json:"width"`
	Height int            `json:"height"`
	Frames []DecodedFrame `json:"frames"`
}

func Import(data []byte, filename string) (*ImportResult, error) {
	ext := strings.ToLower(filename)
	if i := strings.LastIndex(ext, "."); i >= 0 {
		ext = ext[i:]
	}

	switch ext {
	case ".svg", ".svgz":
		return importSVG(data)
	case ".gif":
		return importGIF(data)
	case ".png":
		return importPNG(data)
	case ".webp":
		return importWebP(data)
	case ".jpg", ".jpeg", ".bmp":
		return importStaticImage(data)
	default:
		return importAutoDetect(data)
	}
}

// --- SVG ---

func importSVG(data []byte) (*ImportResult, error) {
	ctx, err := resvg.NewContext(context.Background())
	if err != nil {
		return nil, fmt.Errorf("create resvg context: %w", err)
	}
	defer ctx.Close()

	renderer, err := ctx.NewRenderer()
	if err != nil {
		return nil, fmt.Errorf("create resvg renderer: %w", err)
	}
	defer renderer.Close()

	_ = renderer.LoadSystemFonts()

	w, h := parseSVGDimensions(data)
	var pngData []byte
	if w > 0 && h > 0 {
		pngData, err = renderer.RenderWithSize(data, uint32(w), uint32(h))
	} else {
		pngData, err = renderer.Render(data)
	}
	if err != nil {
		return nil, fmt.Errorf("render svg: %w", err)
	}

	// resvg returns PNG-encoded data, decode it to get RGBA pixels
	img, err := png.Decode(bytes.NewReader(pngData))
	if err != nil {
		return nil, fmt.Errorf("decode svg png output: %w", err)
	}

	w = img.Bounds().Dx()
	h = img.Bounds().Dy()
	if w <= 0 || h <= 0 {
		return nil, fmt.Errorf("svg rendered to zero size")
	}

	return &ImportResult{
		Width:  w,
		Height: h,
		Frames: []DecodedFrame{{
			Pixels:   imageToRGBA(img, w, h),
			Width:    w,
			Height:   h,
			Duration: 83,
			Label:    "Frame 1",
		}},
	}, nil
}

func parseSVGDimensions(data []byte) (int, int) {
	if vb := extractAttr(data, "viewBox"); vb != "" {
		var x, y, w, h float64
		if n, _ := fmt.Sscanf(vb, "%f %f %f %f", &x, &y, &w, &h); n == 4 && w > 0 && h > 0 {
			return int(w), int(h)
		}
	}

	wStr := extractAttr(data, "width")
	hStr := extractAttr(data, "height")
	if wStr != "" && hStr != "" {
		w := parseSVGLength(wStr)
		h := parseSVGLength(hStr)
		if w > 0 && h > 0 {
			return int(w), int(h)
		}
	}

	return 0, 0
}

func extractAttr(data []byte, attr string) string {
	prefix := []byte(attr + `="`)
	start := bytes.Index(data, prefix)
	if start < 0 {
		prefix = []byte(attr + `='`)
		start = bytes.Index(data, prefix)
		if start < 0 {
			return ""
		}
		start += len(prefix)
		if end := bytes.IndexByte(data[start:], '\''); end >= 0 {
			return string(data[start : start+end])
		}
		return ""
	}
	start += len(prefix)
	if end := bytes.IndexByte(data[start:], '"'); end >= 0 {
		return string(data[start : start+end])
	}
	return ""
}

func parseSVGLength(s string) float64 {
	s = strings.TrimSpace(s)
	s = strings.TrimSuffix(s, "px")
	var f float64
	fmt.Sscanf(s, "%f", &f)
	return f
}

// --- GIF ---

func importGIF(data []byte) (*ImportResult, error) {
	img, err := gif.DecodeAll(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("decode gif: %w", err)
	}

	if len(img.Image) == 0 {
		return nil, fmt.Errorf("gif has no frames")
	}

	w := img.Config.Width
	h := img.Config.Height
	bounds := image.Rect(0, 0, w, h)

	frames := make([]DecodedFrame, 0, len(img.Image))
	canvas := image.NewRGBA(bounds)
	disposalCanvas := image.NewRGBA(bounds)

	for i, frame := range img.Image {
		delay := 100
		if i < len(img.Delay) && img.Delay[i] > 0 {
			delay = img.Delay[i] * 10
		}

		// Apply previous frame's disposal
		if i > 0 && i-1 < len(img.Disposal) {
			switch img.Disposal[i-1] {
			case 2:
				draw.Draw(canvas, bounds, image.Transparent, image.Point{}, draw.Src)
			case 3:
				draw.Draw(canvas, bounds, disposalCanvas, image.Point{}, draw.Src)
			}
		}

		// Save canvas state before drawing if this frame uses disposal 3
		if i < len(img.Disposal) && img.Disposal[i] == 3 {
			draw.Draw(disposalCanvas, bounds, canvas, image.Point{}, draw.Src)
		}

		frameBounds := frame.Bounds()
		draw.Draw(canvas, frameBounds, frame, frameBounds.Min, draw.Over)

		frames = append(frames, DecodedFrame{
			Pixels:   imageToRGBA(canvas, w, h),
			Width:    w,
			Height:   h,
			Duration: delay,
			Label:    fmt.Sprintf("Frame %d", i+1),
		})
	}

	return &ImportResult{Width: w, Height: h, Frames: frames}, nil
}

// --- APNG ---

func importPNG(data []byte) (*ImportResult, error) {
	a, err := apng.DecodeAll(bytes.NewReader(data))
	if err != nil {
		return importStaticImage(data)
	}

	if len(a.Frames) == 0 {
		return nil, fmt.Errorf("png has no frames")
	}

	w := a.Frames[0].Image.Bounds().Dx()
	h := a.Frames[0].Image.Bounds().Dy()

	frames := make([]DecodedFrame, 0, len(a.Frames))
	for i, f := range a.Frames {
		delayMs := int(f.GetDelay() * 1000)
		if delayMs <= 0 {
			delayMs = 83
		}
		frames = append(frames, DecodedFrame{
			Pixels:   imageToRGBA(f.Image, w, h),
			Width:    w,
			Height:   h,
			Duration: delayMs,
			Label:    fmt.Sprintf("Frame %d", i+1),
		})
	}

	return &ImportResult{Width: w, Height: h, Frames: frames}, nil
}

// --- WebP ---

func importWebP(data []byte) (*ImportResult, error) {
	w, err := webp.DecodeAll(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("decode webp: %w", err)
	}

	if len(w.Image) == 0 {
		return nil, fmt.Errorf("webp has no frames")
	}

	ww := w.Image[0].Bounds().Dx()
	hh := w.Image[0].Bounds().Dy()

	frames := make([]DecodedFrame, 0, len(w.Image))
	for i, img := range w.Image {
		delayMs := 83
		if i < len(w.Delay) && w.Delay[i] > 0 {
			delayMs = w.Delay[i]
		}
		frames = append(frames, DecodedFrame{
			Pixels:   imageToRGBA(img, ww, hh),
			Width:    ww,
			Height:   hh,
			Duration: delayMs,
			Label:    fmt.Sprintf("Frame %d", i+1),
		})
	}

	return &ImportResult{Width: ww, Height: hh, Frames: frames}, nil
}

// --- Static (PNG, JPG, BMP) ---

func importStaticImage(data []byte) (*ImportResult, error) {
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Errorf("decode image: %w", err)
	}

	w := img.Bounds().Dx()
	h := img.Bounds().Dy()

	return &ImportResult{
		Width:  w,
		Height: h,
		Frames: []DecodedFrame{{
			Pixels:   imageToRGBA(img, w, h),
			Width:    w,
			Height:   h,
			Duration: 83,
			Label:    "Frame 1",
		}},
	}, nil
}

// --- Auto-detect ---

func importAutoDetect(data []byte) (*ImportResult, error) {
	if len(data) >= 6 && (string(data[:6]) == "GIF89a" || string(data[:6]) == "GIF87a") {
		return importGIF(data)
	}
	if len(data) >= 8 && data[0] == 0x89 && data[1] == 'P' && data[2] == 'N' && data[3] == 'G' {
		return importPNG(data)
	}
	if len(data) >= 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP" {
		return importWebP(data)
	}
	if len(data) > 5 && bytes.Contains(data[:minInt(len(data), 512)], []byte("<svg")) {
		return importSVG(data)
	}
	return importStaticImage(data)
}

// --- Helpers ---

func imageToRGBA(img image.Image, w, h int) []byte {
	rgba := image.NewRGBA(image.Rect(0, 0, w, h))
	draw.Draw(rgba, rgba.Bounds(), img, image.Point{}, draw.Src)
	return rgba.Pix
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}
