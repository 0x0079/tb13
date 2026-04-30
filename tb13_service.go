package main

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"changeme/backend/export"
	"changeme/backend/import"
	"changeme/backend/models"
	"changeme/backend/palette"
	"changeme/backend/project"
	"github.com/wailsapp/wails/v3/pkg/application"
)

type TB13Service struct {
	app         *application.App
	agentServer *AgentServer
}

func (s *TB13Service) SetApp(app *application.App) {
	s.app = app
}

func (s *TB13Service) SetAgentServer(as *AgentServer) {
	s.agentServer = as
}

// AgentResponse is called from the frontend to send back the result of an agent command.
func (s *TB13Service) AgentResponse(id string, success bool, result string, errMsg string) {
	if s.agentServer == nil {
		return
	}
	s.agentServer.HandleFrontendResponse(agentResponse{
		ID:      id,
		Success: success,
		Result:  result,
		Error:   errMsg,
	})
}

func (s *TB13Service) ServiceName() string {
	return "TB13Service"
}

func (s *TB13Service) NewProject(width, height int) models.TB13Project {
	return project.NewProject(width, height)
}

func (s *TB13Service) SaveProject(p models.TB13Project, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return project.SaveProject(p, path)
}

func (s *TB13Service) OpenProject(path string) (models.TB13Project, error) {
	if path == "" {
		return models.TB13Project{}, errors.New("path is required")
	}
	return project.OpenProject(path)
}

func (s *TB13Service) SaveProjectDialog(p models.TB13Project) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Save TB13 Project").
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

func (s *TB13Service) OpenProjectDialog() (models.TB13Project, error) {
	if s.app == nil {
		return models.TB13Project{}, errors.New("app not ready")
	}
	path, err := s.app.Dialog.OpenFile().
		SetTitle("Open TB13 Project").
		CanChooseFiles(true).
		PromptForSingleSelection()
	if err != nil {
		return models.TB13Project{}, err
	}
	if path == "" {
		return models.TB13Project{}, nil
	}
	return project.OpenProject(path)
}

func (s *TB13Service) ExportPNG(pixels []byte, width, height int, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return export.WritePNG(pixels, width, height, path)
}

func (s *TB13Service) ExportPNGDialog(pixels []byte, width, height int) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Export PNG").
		SetFilename("tb13.png").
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

func (s *TB13Service) ExportGIF(frames []models.ExportFrame, width, height, fps int, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return export.WriteGIF(frames, width, height, fps, path)
}

func (s *TB13Service) ExportGIFDialog(frames []models.ExportFrame, width, height, fps int) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Export GIF").
		SetFilename("tb13.gif").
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

func (s *TB13Service) ExportSVG(pixels []byte, width, height int) (string, error) {
	return export.BuildSVG(pixels, width, height)
}

func (s *TB13Service) ExportAnimatedSVG(frames []models.ExportFrame, width, height, fps int, loop bool) (string, error) {
	return export.BuildAnimatedSVG(frames, width, height, fps, loop)
}

func (s *TB13Service) ExportLottie(frames []models.ExportFrame, width, height, fps int) (string, error) {
	return export.BuildLottie(frames, width, height, fps)
}

func (s *TB13Service) ExportSpriteSheet(frames []models.ExportFrame, width, height int, path string) error {
	if path == "" {
		return errors.New("path is required")
	}
	return export.WriteSpriteSheet(frames, width, height, path)
}

func (s *TB13Service) ImportPalette(path string) (models.Palette, error) {
	if path == "" {
		return models.Palette{}, errors.New("path is required")
	}
	return palette.ImportPalette(path)
}

func (s *TB13Service) ImportPaletteDialog() (models.Palette, error) {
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

func (s *TB13Service) ExportPaletteDialog(p models.Palette) (string, error) {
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

func (s *TB13Service) ImportImageDialog() (*importimg.ImportResult, error) {
	if s.app == nil {
		return nil, errors.New("app not ready")
	}
	path, err := s.app.Dialog.OpenFile().
		SetTitle("Import Image").
		CanChooseFiles(true).
		PromptForSingleSelection()
	if err != nil {
		return nil, err
	}
	if path == "" {
		return nil, nil
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, fmt.Errorf("read image file: %w", err)
	}
	return importimg.Import(data, filepath.Base(path))
}

func (s *TB13Service) GetAppVersion() string {
	return "TB13 1.0.0"
}

func (s *TB13Service) ShowAbout() {
	if s.app == nil {
		return
	}
	s.app.Dialog.Info().
		SetTitle("About TB13").
		SetMessage("TB13\nPixel editor powered by Wails3 + Go.").
		Show()
}

func (s *TB13Service) WriteTextFile(path string, content string) error {
	if path == "" {
		return errors.New("path is required")
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		return fmt.Errorf("write text file: %w", err)
	}
	return nil
}

// SaveBinaryFileDialog prompts the user for a save location, then writes the
// supplied bytes there. Used by the 3D Medal Studio to save GLB/STL exports.
// Returns the chosen path on success, empty string if the user cancelled.
func (s *TB13Service) SaveBinaryFileDialog(defaultName string, data []byte) (string, error) {
	if s.app == nil {
		return "", errors.New("app not ready")
	}
	path, err := s.app.Dialog.SaveFile().
		SetMessage("Save File").
		SetFilename(defaultName).
		PromptForSingleSelection()
	if err != nil {
		return "", err
	}
	if path == "" {
		return "", nil
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return "", fmt.Errorf("write binary file: %w", err)
	}
	return path, nil
}

func defaultProjectName(name string) string {
	if name == "" {
		return "untitled.spm.json"
	}
	return name + ".spm.json"
}
