package project

import (
	"encoding/json"
	"fmt"
	"os"
	"time"

	"changeme/backend/models"
)

func NewProject(width, height int) models.TB13Project {
	now := time.Now().Format(time.RFC3339)
	return models.TB13Project{
		Version:      "1.0",
		Name:         "Untitled",
		CanvasWidth:  width,
		CanvasHeight: height,
		Palette: models.Palette{
			Name: "default",
			Colors: []string{
				"#F7F2EF", "#ECD9D4", "#D06458",
				"#EFC6A4", "#D8AF7E", "#B4874D",
				"#D6D7C8", "#9DA77B", "#70906B",
				"#B7CCD0", "#9CB8D4", "#ADB3D8",
			},
		},
		Frames:    []models.SerializedFrame{},
		CreatedAt: now,
		UpdatedAt: now,
	}
}

func SaveProject(project models.TB13Project, path string) error {
	project.UpdatedAt = time.Now().Format(time.RFC3339)
	if project.CreatedAt == "" {
		project.CreatedAt = project.UpdatedAt
	}
	data, err := json.MarshalIndent(project, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal project: %w", err)
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		return fmt.Errorf("write project: %w", err)
	}
	return nil
}

func OpenProject(path string) (models.TB13Project, error) {
	var result models.TB13Project
	data, err := os.ReadFile(path)
	if err != nil {
		return result, fmt.Errorf("read project: %w", err)
	}
	if err := json.Unmarshal(data, &result); err != nil {
		return result, fmt.Errorf("parse project json: %w", err)
	}
	return result, nil
}
