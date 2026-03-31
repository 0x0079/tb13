package export

import (
	"fmt"
	"image"
	"image/color/palette"
	"image/draw"
	"image/gif"
	"math"
	"os"

	"changeme/backend/models"
)

func WriteGIF(frames []models.ExportFrame, width, height, fps int, path string) error {
	if len(frames) == 0 {
		return fmt.Errorf("no frames to export")
	}
	if fps <= 0 {
		fps = 12
	}

	gifData := &gif.GIF{}
	defaultDelay := int(math.Round(100.0 / float64(fps)))
	if defaultDelay < 1 {
		defaultDelay = 1
	}

	for _, frame := range frames {
		if err := models.ValidateRGBA(frame.Pixels, width, height); err != nil {
			return err
		}

		src := image.NewNRGBA(image.Rect(0, 0, width, height))
		copy(src.Pix, frame.Pixels)

		dst := image.NewPaletted(src.Bounds(), palette.Plan9)
		draw.FloydSteinberg.Draw(dst, src.Bounds(), src, image.Point{})

		delay := defaultDelay
		if frame.Duration > 0 {
			delay = int(math.Round(float64(frame.Duration) / 10.0))
			if delay < 1 {
				delay = 1
			}
		}

		gifData.Image = append(gifData.Image, dst)
		gifData.Delay = append(gifData.Delay, delay)
	}

	file, err := os.Create(path)
	if err != nil {
		return fmt.Errorf("create gif: %w", err)
	}
	defer file.Close()

	if err := gif.EncodeAll(file, gifData); err != nil {
		return fmt.Errorf("encode gif: %w", err)
	}
	return nil
}
