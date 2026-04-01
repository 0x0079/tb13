package export

import (
	"fmt"
	"strings"

	"changeme/backend/models"
)

func BuildSVG(pixels []byte, width, height int) (string, error) {
	if err := models.ValidateRGBA(pixels, width, height); err != nil {
		return "", err
	}

	var b strings.Builder
	b.WriteString(fmt.Sprintf("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 %d %d\" shape-rendering=\"crispEdges\">", width, height))

	for y := 0; y < height; y++ {
		for x := 0; x < width; x++ {
			offset := (y*width + x) * 4
			r := pixels[offset]
			g := pixels[offset+1]
			bl := pixels[offset+2]
			a := pixels[offset+3]
			if a == 0 {
				continue
			}

			if a == 255 {
				b.WriteString(fmt.Sprintf("<rect x=\"%d\" y=\"%d\" width=\"1\" height=\"1\" fill=\"#%02x%02x%02x\"/>", x, y, r, g, bl))
			} else {
				opacity := float64(a) / 255.0
				b.WriteString(fmt.Sprintf("<rect x=\"%d\" y=\"%d\" width=\"1\" height=\"1\" fill=\"#%02x%02x%02x\" fill-opacity=\"%.3f\"/>", x, y, r, g, bl, opacity))
			}
		}
	}

	b.WriteString("</svg>")
	return b.String(), nil
}

// BuildAnimatedSVG generates an SVG with CSS keyframe animation from multiple frames.
// Each frame is a <g> group with its own animation-delay so that exactly one frame
// is visible at any time. Uses opacity toggling with steps(1) for instant frame switches.
func BuildAnimatedSVG(frames []models.ExportFrame, width, height, fps int, loop bool) (string, error) {
	if len(frames) == 0 {
		return "", fmt.Errorf("no frames")
	}
	for i, f := range frames {
		if err := models.ValidateRGBA(f.Pixels, width, height); err != nil {
			return "", fmt.Errorf("frame %d: %w", i, err)
		}
	}

	totalDuration := float64(len(frames)) / float64(fps)
	stepPct := 100.0 / float64(len(frames))

	var b strings.Builder
	b.WriteString(fmt.Sprintf("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 %d %d\" shape-rendering=\"crispEdges\">", width, height))

	// CSS: each frame group is invisible by default (opacity:0).
	// The "show" keyframe pulses opacity to 1 for exactly one step.
	// Each g.fN gets a negative delay so it starts mid-animation at its correct slot.
	b.WriteString("<style>")
	b.WriteString("g{opacity:0}")
	b.WriteString(fmt.Sprintf("@keyframes show{0%%{opacity:1}%.4f%%{opacity:0}}", stepPct))
	for i := range frames {
		delay := -float64(i) / float64(fps)
		b.WriteString(fmt.Sprintf(".f%d{animation:show %.4fs steps(1) %s infinite;animation-delay:%.4fs}",
			i, totalDuration, loopCount(loop), delay))
	}
	b.WriteString("</style>")

	// Render each frame as a <g> group
	for i, frame := range frames {
		b.WriteString(fmt.Sprintf("<g class=\"f%d\">", i))
		for y := 0; y < height; y++ {
			for x := 0; x < width; x++ {
				offset := (y*width + x) * 4
				a := frame.Pixels[offset+3]
				if a == 0 {
					continue
				}
				r := frame.Pixels[offset]
				g := frame.Pixels[offset+1]
				bl := frame.Pixels[offset+2]
				if a == 255 {
					b.WriteString(fmt.Sprintf("<rect x=\"%d\" y=\"%d\" width=\"1\" height=\"1\" fill=\"#%02x%02x%02x\"/>", x, y, r, g, bl))
				} else {
					opacity := float64(a) / 255.0
					b.WriteString(fmt.Sprintf("<rect x=\"%d\" y=\"%d\" width=\"1\" height=\"1\" fill=\"#%02x%02x%02x\" fill-opacity=\"%.3f\"/>", x, y, r, g, bl, opacity))
				}
			}
		}
		b.WriteString("</g>")
	}

	b.WriteString("</svg>")
	return b.String(), nil
}

func loopCount(loop bool) string {
	if loop {
		return ""
	}
	return "1"
}
