package palette

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"changeme/backend/models"
)

func ImportPalette(path string) (models.Palette, error) {
	ext := strings.ToLower(filepath.Ext(path))
	switch ext {
	case ".hex", ".txt":
		return importHEX(path)
	case ".pal":
		return importPAL(path)
	default:
		return importHEX(path)
	}
}

func ExportHEX(path string, pal models.Palette) error {
	if len(pal.Colors) == 0 {
		return fmt.Errorf("palette has no colors")
	}
	var b strings.Builder
	for _, color := range pal.Colors {
		c := normalizeHex(color)
		if c == "" {
			continue
		}
		b.WriteString(c)
		b.WriteByte('\n')
	}
	return os.WriteFile(path, []byte(b.String()), 0o644)
}

func importHEX(path string) (models.Palette, error) {
	file, err := os.Open(path)
	if err != nil {
		return models.Palette{}, err
	}
	defer file.Close()

	pal := models.Palette{Name: strings.TrimSuffix(filepath.Base(path), filepath.Ext(path))}
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, ";") {
			continue
		}
		if color := normalizeHex(line); color != "" {
			pal.Colors = append(pal.Colors, color)
		}
	}
	if err := scanner.Err(); err != nil {
		return models.Palette{}, err
	}
	if len(pal.Colors) == 0 {
		return models.Palette{}, fmt.Errorf("no colors found")
	}
	return pal, nil
}

func importPAL(path string) (models.Palette, error) {
	file, err := os.Open(path)
	if err != nil {
		return models.Palette{}, err
	}
	defer file.Close()

	pal := models.Palette{Name: strings.TrimSuffix(filepath.Base(path), filepath.Ext(path))}
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}
		upper := strings.ToUpper(line)
		if upper == "JASC-PAL" || strings.HasPrefix(upper, "0100") {
			continue
		}
		if isDigits(line) {
			continue
		}

		parts := strings.Fields(line)
		if len(parts) >= 3 {
			color := rgbToHex(parts[0], parts[1], parts[2])
			if color != "" {
				pal.Colors = append(pal.Colors, color)
			}
		}
	}
	if err := scanner.Err(); err != nil {
		return models.Palette{}, err
	}
	if len(pal.Colors) == 0 {
		return models.Palette{}, fmt.Errorf("no colors found in pal file")
	}
	return pal, nil
}

func normalizeHex(raw string) string {
	value := strings.ToUpper(strings.TrimSpace(raw))
	value = strings.TrimPrefix(value, "#")
	if len(value) == 3 {
		value = string([]byte{value[0], value[0], value[1], value[1], value[2], value[2]})
	}
	if len(value) != 6 {
		return ""
	}
	for _, ch := range value {
		if (ch < '0' || ch > '9') && (ch < 'A' || ch > 'F') {
			return ""
		}
	}
	return "#" + value
}

func rgbToHex(r, g, b string) string {
	var ri, gi, bi int
	if _, err := fmt.Sscanf(r+" "+g+" "+b, "%d %d %d", &ri, &gi, &bi); err != nil {
		return ""
	}
	if ri < 0 || ri > 255 || gi < 0 || gi > 255 || bi < 0 || bi > 255 {
		return ""
	}
	return fmt.Sprintf("#%02X%02X%02X", ri, gi, bi)
}

func isDigits(s string) bool {
	for _, ch := range s {
		if ch < '0' || ch > '9' {
			return false
		}
	}
	return len(s) > 0
}
