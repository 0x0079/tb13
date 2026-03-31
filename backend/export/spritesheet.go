package export

import (
	"fmt"
	"image"
	"image/draw"
	"image/png"
	"os"

	"changeme/backend/models"
)

func WriteSpriteSheet(frames []models.ExportFrame, width, height int, path string) error {
	if len(frames) == 0 {
		return fmt.Errorf("no frames to export")
	}

	sheet := image.NewNRGBA(image.Rect(0, 0, width*len(frames), height))
	for i, frame := range frames {
		if err := models.ValidateRGBA(frame.Pixels, width, height); err != nil {
			return err
		}
		src := image.NewNRGBA(image.Rect(0, 0, width, height))
		copy(src.Pix, frame.Pixels)
		draw.Draw(sheet, image.Rect(i*width, 0, (i+1)*width, height), src, image.Point{}, draw.Src)
	}

	file, err := os.Create(path)
	if err != nil {
		return fmt.Errorf("create spritesheet: %w", err)
	}
	defer file.Close()

	if err := png.Encode(file, sheet); err != nil {
		return fmt.Errorf("encode spritesheet: %w", err)
	}
	return nil
}
