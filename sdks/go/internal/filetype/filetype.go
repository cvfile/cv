// Package filetype registers the .cv file type with the operating system of the current user, so a double
// click opens a .cv file in the user's PDF viewer. Every change stays in the user's own account.
package filetype

import (
	"fmt"
	"os/exec"
	"strings"
)

// Register declares the .cv file type. It can run again at any time.
func Register() error { return register() }

// Unregister removes what Register declared.
func Unregister() error { return unregister() }

func run(name string, args ...string) error {
	out, err := exec.Command(name, args...).CombinedOutput()
	if err != nil {
		return fmt.Errorf("%s: %w: %s", name, err, strings.TrimSpace(string(out)))
	}
	return nil
}
