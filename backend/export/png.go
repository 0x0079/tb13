package export

import (
	"fmt"
	"image"
	"image/png"
	"os"

	"changeme/backend/models"
)

func WritePNG(pixels []byte, width, height int, path string) error {
	if err := models.ValidateRGBA(pixels, width, height); err != nil {
		return err
	}
	img := image.NewNRGBA(image.Rect(0, 0, width, height))
	copy(img.Pix, pixels)

	file, err := os.Create(path)
	if err != nil {
		return fmt.Errorf("create png: %w", err)
	}
	defer file.Close()

	if err := png.Encode(file, img); err != nil {
		return fmt.Errorf("encode png: %w", err)
	}
	return nil
}
