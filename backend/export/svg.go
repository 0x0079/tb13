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
