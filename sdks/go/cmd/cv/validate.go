package main

import (
	"fmt"
	"os"

	cv "github.com/cvfile/cv/sdks/go/cv"
)

func cmdValidate(args []string) int {
	if len(args) == 0 {
		fmt.Fprintln(os.Stderr, "validate: missing <file.cv>")
		return 64
	}
	path := args[0]
	strict := false
	for _, a := range args[1:] {
		if a == "--strict" {
			strict = true
		}
	}
	data, err := os.ReadFile(path)
	if err != nil {
		fmt.Fprintf(os.Stderr, "read %s: %v\n", path, err)
		return 66
	}
	report := cv.Validate(data, cv.ValidateOptions{Strict: strict})
	verdict := "PASS"
	if !report.OK {
		verdict = "FAIL"
	}
	fmt.Printf("%s %s (%s, %d issues)\n", verdict, path, report.Level, len(report.Issues))
	for _, i := range report.Issues {
		fmt.Printf("  [%s] %s: %s\n", i.Level, i.Code, i.Message)
	}
	if !report.OK {
		return 65
	}
	return 0
}
