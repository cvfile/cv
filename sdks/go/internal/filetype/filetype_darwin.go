package filetype

import (
	_ "embed"
	"os"
	"path/filepath"
)

const launchServices = "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"

//go:embed macos/Info.plist
var infoPlist []byte

//go:embed macos/cv-file
var executable []byte

// bundlePath is in ~/Applications, one of the folders macOS reads again when it rebuilds its file type database.
func bundlePath() (string, error) {
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(home, "Applications", "CV File.app"), nil
}

func register() error {
	bundle, err := bundlePath()
	if err != nil {
		return err
	}
	contents := filepath.Join(bundle, "Contents")
	if err := os.MkdirAll(filepath.Join(contents, "MacOS"), 0o755); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(contents, "Info.plist"), infoPlist, 0o644); err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(contents, "MacOS", "cv-file"), executable, 0o755); err != nil {
		return err
	}
	return run(launchServices, "-f", bundle)
}

func unregister() error {
	bundle, err := bundlePath()
	if err != nil {
		return err
	}
	if _, err := os.Stat(bundle); os.IsNotExist(err) {
		return nil
	}
	if err := run(launchServices, "-u", bundle); err != nil {
		return err
	}
	return os.RemoveAll(bundle)
}
