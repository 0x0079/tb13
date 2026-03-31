package export

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"image"
	"image/png"

	"changeme/backend/models"
)

type lottieRoot struct {
	Version  string        `json:"v"`
	FrameRt  int           `json:"fr"`
	InPoint  int           `json:"ip"`
	OutPoint int           `json:"op"`
	Width    int           `json:"w"`
	Height   int           `json:"h"`
	Name     string        `json:"nm"`
	Assets   []lottieAsset `json:"assets"`
	Layers   []lottieLayer `json:"layers"`
}

type lottieAsset struct {
	ID     string `json:"id"`
	Width  int    `json:"w"`
	Height int    `json:"h"`
	Path   string `json:"p"`
	Embed  int    `json:"e"`
}

type lottieLayer struct {
	DDD int             `json:"ddd"`
	Ind int             `json:"ind"`
	Typ int             `json:"ty"`
	Nam string          `json:"nm"`
	Ref string          `json:"refId"`
	Ks  lottieTransform `json:"ks"`
	Ao  int             `json:"ao"`
	IP  int             `json:"ip"`
	OP  int             `json:"op"`
	ST  int             `json:"st"`
	BM  int             `json:"bm"`
}

type lottieTransform struct {
	Opacity lottieValue    `json:"o"`
	Rotate  lottieValue    `json:"r"`
	Pos     lottieVecValue `json:"p"`
	Anchor  lottieVecValue `json:"a"`
	Scale   lottieVecValue `json:"s"`
}

type lottieValue struct {
	A int `json:"a"`
	K int `json:"k"`
}

type lottieVecValue struct {
	A int   `json:"a"`
	K []int `json:"k"`
}

func BuildLottie(frames []models.ExportFrame, width, height, fps int) (string, error) {
	if len(frames) == 0 {
		return "", fmt.Errorf("no frames to export")
	}
	if fps <= 0 {
		fps = 12
	}

	assets := make([]lottieAsset, 0, len(frames))
	layers := make([]lottieLayer, 0, len(frames))

	for i, frame := range frames {
		if err := models.ValidateRGBA(frame.Pixels, width, height); err != nil {
			return "", err
		}
		uri, err := frameToDataURI(frame.Pixels, width, height)
		if err != nil {
			return "", err
		}
		assetID := fmt.Sprintf("frame_%d", i)
		assets = append(assets, lottieAsset{ID: assetID, Width: width, Height: height, Path: uri, Embed: 1})
		layers = append(layers, lottieLayer{
			DDD: 0,
			Ind: i + 1,
			Typ: 2,
			Nam: fmt.Sprintf("Frame %d", i+1),
			Ref: assetID,
			Ks: lottieTransform{
				Opacity: lottieValue{A: 0, K: 100},
				Rotate:  lottieValue{A: 0, K: 0},
				Pos:     lottieVecValue{A: 0, K: []int{width / 2, height / 2, 0}},
				Anchor:  lottieVecValue{A: 0, K: []int{width / 2, height / 2, 0}},
				Scale:   lottieVecValue{A: 0, K: []int{100, 100, 100}},
			},
			Ao: 0,
			IP: i,
			OP: i + 1,
			ST: 0,
			BM: 0,
		})
	}

	root := lottieRoot{
		Version:  "5.7.0",
		FrameRt:  fps,
		InPoint:  0,
		OutPoint: len(frames),
		Width:    width,
		Height:   height,
		Name:     "SPM3000 Export",
		Assets:   assets,
		Layers:   layers,
	}

	data, err := json.MarshalIndent(root, "", "  ")
	if err != nil {
		return "", fmt.Errorf("marshal lottie: %w", err)
	}
	return string(data), nil
}

func frameToDataURI(pixels []byte, width, height int) (string, error) {
	img := image.NewNRGBA(image.Rect(0, 0, width, height))
	copy(img.Pix, pixels)

	var buf bytes.Buffer
	if err := png.Encode(&buf, img); err != nil {
		return "", fmt.Errorf("encode frame png: %w", err)
	}
	encoded := base64.StdEncoding.EncodeToString(buf.Bytes())
	return "data:image/png;base64," + encoded, nil
}
