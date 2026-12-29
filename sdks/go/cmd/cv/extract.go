package main

import (
	"fmt"
	"os"
	"strings"

	cv "github.com/cvfile/cv/sdks/go/cv"
)

// cmdExtract writes the requested payload to stdout. Before emitting anything
// it validates the file: an invalid file (for example one carrying a forbidden
// JavaScript action that a verbatim --format pdf passthrough would propagate)
// produces a one-line warning on stderr while stdout stays untouched, so piping
// is unaffected. With --require-valid the extraction is refused instead.
func cmdExtract(args []string) int {
	if len(args) == 0 {
		fmt.Fprintln(os.Stderr, "extract: missing <file.cv>")
		return 64
	}
	path := args[0]
	format := "pdf"
	requireValid := false
	for i := 1; i < len(args); i++ {
		switch args[i] {
		case "--format":
			if i+1 < len(args) {
				format = args[i+1]
				i++
			}
		case "--require-valid":
			requireValid = true
		}
	}
	data, err := os.ReadFile(path)
	if err != nil {
		fmt.Fprintf(os.Stderr, "read %s: %v\n", path, err)
		return 66
	}
	if code := warnOrRejectInvalid(path, data, requireValid); code != 0 {
		return code
	}
	return writePayload(data, format)
}

// writePayload writes one representation of the file to stdout.
func writePayload(data []byte, format string) int {
	switch format {
	case "md", "markdown":
		md, err := cv.ExtractMarkdown(data, "")
		if err != nil {
			fmt.Fprintf(os.Stderr, "extract markdown: %v\n", err)
			return 65
		}
		fmt.Print(md)
	case "html":
		html, err := cv.ExtractHTML(data, "")
		if err != nil {
			fmt.Fprintf(os.Stderr, "extract html: %v\n", err)
			return 65
		}
		fmt.Print(html)
	case "pdf":
		_, err := os.Stdout.Write(data)
		if err != nil {
			fmt.Fprintf(os.Stderr, "write: %v\n", err)
			return 1
		}
	default:
		fmt.Fprintf(os.Stderr, "extract: unknown format %q (try: md, html, pdf)\n", format)
		return 64
	}
	return 0
}

// warnOrRejectInvalid runs the lenient validator (which includes the forbidden
// construct scan of spec section 3.4) over the file about to be extracted.
// A clean file returns 0 silently. An invalid file returns 65 when
// requireValid is set; otherwise it prints a one-line warning to stderr and
// returns 0 so the extraction proceeds and stdout piping is unaffected.
func warnOrRejectInvalid(path string, data []byte, requireValid bool) int {
	report := cv.Validate(data, cv.ValidateOptions{})
	if report.OK {
		return 0
	}
	codes := make([]string, 0, len(report.Issues))
	for _, i := range report.Issues {
		if i.Level == "error" {
			codes = append(codes, i.Code)
		}
	}
	summary := strings.Join(codes, ", ")
	if requireValid {
		fmt.Fprintf(os.Stderr, "extract: %s fails validation (%s); refusing to extract (--require-valid)\n", path, summary)
		return 65
	}
	fmt.Fprintf(os.Stderr, "warning: %s fails validation (%s); output may be unsafe, run 'cv validate %s' for details\n", path, summary, path)
	return 0
}
