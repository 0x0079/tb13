package models

import "errors"

type Palette struct {
	Name   string   `json:"name"`
	Colors []string `json:"colors"`
}

type SerializedFrame struct {
	ID       string `json:"id"`
	Label    string `json:"label"`
	Duration int    `json:"duration"`
	Pixels   string `json:"pixels"`
}

type TB13Project struct {
	Version      string            `json:"version"`
	Name         string            `json:"name"`
	CanvasWidth  int               `json:"canvasWidth"`
	CanvasHeight int               `json:"canvasHeight"`
	Palette      Palette           `json:"palette"`
	Frames       []SerializedFrame `json:"frames"`
	CreatedAt    string            `json:"createdAt"`
	UpdatedAt    string            `json:"updatedAt"`
}

type ExportFrame struct {
	Pixels   []byte `json:"pixels"`
	Duration int    `json:"duration"`
	Label    string `json:"label"`
}

func ValidateRGBA(pixels []byte, width, height int) error {
	if width <= 0 || height <= 0 {
		return errors.New("invalid canvas size")
	}
	expected := width * height * 4
	if len(pixels) != expected {
		return errors.New("invalid RGBA payload length")
	}
	return nil
}
