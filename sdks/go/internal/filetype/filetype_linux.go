package filetype

import (
	_ "embed"
	"os"
	"path/filepath"
)

//go:embed linux/application-vnd.cv+pdf.xml
var mimeInfo []byte

// mimeRoot is the user's shared-mime-info database, under XDG_DATA_HOME.
func mimeRoot() (string, error) {
	if data := os.Getenv("XDG_DATA_HOME"); data != "" {
		return filepath.Join(data, "mime"), nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(home, ".local", "share", "mime"), nil
}

func register() error {
	root, err := mimeRoot()
	if err != nil {
		return err
	}
	packages := filepath.Join(root, "packages")
	if err := os.MkdirAll(packages, 0o755); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(packages, "application-vnd.cv+pdf.xml"), mimeInfo, 0o644); err != nil {
		return err
	}
	return run("update-mime-database", root)
}

func unregister() error {
	root, err := mimeRoot()
	if err != nil {
		return err
	}
	err = os.Remove(filepath.Join(root, "packages", "application-vnd.cv+pdf.xml"))
	if os.IsNotExist(err) {
		return nil
	}
	if err != nil {
		return err
	}
	return run("update-mime-database", root)
}
