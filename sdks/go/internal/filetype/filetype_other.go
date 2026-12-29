//go:build !darwin && !linux && !windows

package filetype

import (
	"fmt"
	"runtime"
)

func register() error   { return fmt.Errorf("no file type registration on %s", runtime.GOOS) }
func unregister() error { return fmt.Errorf("no file type registration on %s", runtime.GOOS) }
