package main

import (
	"fmt"
	"os"

	"github.com/cvfile/cv/sdks/go/internal/filetype"
)

// cmdAssociate declares the .cv file type to the operating system, or takes the declaration away.
func cmdAssociate(args []string) int {
	apply, done := filetype.Register, "A double click now opens .cv files in your PDF viewer."
	switch {
	case len(args) == 1 && args[0] == "--remove":
		apply, done = filetype.Unregister, "The .cv file type is no longer declared for your account."
	case len(args) > 0:
		fmt.Fprintln(os.Stderr, "associate: usage: cv associate [--remove]")
		return 64
	}
	if err := apply(); err != nil {
		fmt.Fprintf(os.Stderr, "associate: %v\n", err)
		return 1
	}
	fmt.Println(done)
	return 0
}
