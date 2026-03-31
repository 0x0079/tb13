package main

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"changeme/backend/export"
	"changeme/backend/models"
	"changeme/backend/palette"
	"changeme/backend/project"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type SPMService struct {
	app *application.App
}

func (s *SPMService) SetApp(app *application.App) {
	s.app = app
}

func (s *SPMService) ServiceName() string {
	return "SPMService"
}

func (s *SPMService) NewProject(width, height int) models.SPMProject {
	return project.NewProject(width, height)
}

func (s *SPMService) SaveProject(p models.SPMProject, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return project.SaveProject(p, path)
}

func (s *SPMService) OpenProject(path string) (models.SPMProject, error) {
	if path == "" {
		return models.SPMProject{}, errors.New("path is required")
	}
	return project.OpenProject(path)
}

func (s *SPMService) SaveProjectDialog(p models.SPMProject) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Save SPM3000 Project").
		SetFilename(defaultProjectName(p.Name)).
		PromptForSingleSelection()
	if err != nil {
		return "", err
	}
	if path == "" {
		return "", nil
	}
	if filepath.Ext(path) == "" {
		path += ".spm.json"
	}
	return path, project.SaveProject(p, path)
}

func (s *SPMService) OpenProjectDialog() (models.SPMProject, error) {
	if s.app == nil {
		return models.SPMProject{}, errors.New("app not ready")
	}
	path, err := s.app.Dialog.OpenFile().
		SetTitle("Open SPM3000 Project").
		CanChooseFiles(true).
		PromptForSingleSelection()
	if err != nil {
		return models.SPMProject{}, err
	}
	if path == "" {
		return models.SPMProject{}, nil
	}
	return project.OpenProject(path)
}

func (s *SPMService) ExportPNG(pixels []byte, width, height int, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return export.WritePNG(pixels, width, height, path)
}

func (s *SPMService) ExportPNGDialog(pixels []byte, width, height int) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Export PNG").
		SetFilename("spm3000.png").
		PromptForSingleSelection()
	if err != nil {
		return "", err
	}
	if path == "" {
		return "", nil
	}
	if filepath.Ext(path) == "" {
		path += ".png"
	}
	return path, export.WritePNG(pixels, width, height, path)
}

func (s *SPMService) ExportGIF(frames []models.ExportFrame, width, height, fps int, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return export.WriteGIF(frames, width, height, fps, path)
}

func (s *SPMService) ExportGIFDialog(frames []models.ExportFrame, width, height, fps int) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Export GIF").
		SetFilename("spm3000.gif").
		PromptForSingleSelection()
	if err != nil {
		return "", err
	}
	if path == "" {
		return "", nil
	}
	if filepath.Ext(path) == "" {
		path += ".gif"
	}
	return path, export.WriteGIF(frames, width, height, fps, path)
}

func (s *SPMService) ExportSVG(pixels []byte, width, height int) (string, error) {
	return export.BuildSVG(pixels, width, height)
}

func (s *SPMService) ExportLottie(frames []models.ExportFrame, width, height, fps int) (string, error) {
	return export.BuildLottie(frames, width, height, fps)
}

func (s *SPMService) ExportSpriteSheet(frames []models.ExportFrame, width, height int, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return export.WriteSpriteSheet(frames, width, height, path)
}

func (s *SPMService) ImportPalette(path string) (models.Palette, error) {
	if path == "" {
		return models.Palette{}, errors.New("path is required")
	}
	return palette.ImportPalette(path)
}

func (s *SPMService) ImportPaletteDialog() (models.Palette, error) {
	if s.app == nil {
		return models.Palette{}, errors.New("app not ready")
	}
	path, err := s.app.Dialog.OpenFile().
		SetTitle("Import Palette").
		CanChooseFiles(true).
		PromptForSingleSelection()
	if err != nil {
		return models.Palette{}, err
	}
	if path == "" {
		return models.Palette{}, nil
	}
	return palette.ImportPalette(path)
}

func (s *SPMService) ExportPaletteDialog(p models.Palette) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Export Palette").
		SetFilename("palette.hex").
		PromptForSingleSelection()
	if err != nil {
		return "", err
	}
	if path == "" {
		return "", nil
	}
	if filepath.Ext(path) == "" {
		path += ".hex"
	}
	return path, palette.ExportHEX(path, p)
}

func (s *SPMService) GetAppVersion() string {
	return "SPM3000 1.0.0"
}

func (s *SPMService) ShowAbout() {
	if s.app == nil {
		return
	}
	s.app.Dialog.Info().
		SetTitle("About SPM3000").
		SetMessage("SPM3000\nPixel editor powered by Wails3 + Go.").
		Show()
}

func (s *SPMService) WriteTextFile(path string, content string) error {
	if path == "" {
		return errors.New("path is required")
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		return fmt.Errorf("write text file: %w", err)
	}
	return nil
}

func defaultProjectName(name string) string {
	if name == "" {
		return "untitled.spm.json"
	}
	return name + ".spm.json"
}
