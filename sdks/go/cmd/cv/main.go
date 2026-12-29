// Command cv is the canonical command-line interface for the .cv open file
// format. It ships the reader path (extract / inspect / validate / search), the
// writer (pack), all backed by the cv Go SDK, and the registration of the .cv
// file type (associate).
package main

import (
	"fmt"
	"os"

	cv "github.com/cvfile/cv/sdks/go/cv"
)

// Build metadata injected at release time by GoReleaser via
// -ldflags "-X main.version=... -X main.commit=... -X main.date=...".
// The defaults deliberately mark a build that did not go through the
// release pipeline, so a "-dev" version is never mistaken for a release.
var (
	version = "0.3.2-dev"
	commit  = "unknown"
	date    = ""
)

const usage = `cv: the .cv open file format CLI

Usage:
  cv pack    --pdf <file.pdf> -o <out.cv> [--md <f>] [--html <f>] [--json <f>]
             [--lang <bcp47>] [--primary <name>] [--embeddings <f>]
  cv extract <file.cv> [--format pdf|md|html] [--require-valid]
             (--format defaults to pdf)
  cv inspect <file.cv> [--json]
  cv validate <file.cv> [--strict]
  cv search  <file.cv> "<query>" [--k 5] [--model BAAI/bge-m3]
  cv associate [--remove]
  cv version
  cv help

Notes:
  cv pack wraps an input PDF plus one or more text representations (markdown,
  html, json) into a .cv. At least one of --md / --html / --json is required.

  cv extract warns on stderr when the file fails validation (for example a
  forbidden JavaScript action) but still writes the payload to stdout. Pass
  --require-valid to refuse extraction from an invalid file instead.

  cv search calls the Hugging Face Inference API to embed the query in the
  same model space the file was packed with. Set HF_TOKEN in the env.

  cv associate declares the .cv file type for your account, so a double click
  opens a .cv file in your PDF viewer. --remove takes the declaration away.
`

func main() {
	if len(os.Args) < 2 {
		fmt.Fprint(os.Stderr, usage)
		os.Exit(64)
	}

	args := os.Args[1:]
	cmd := args[0]
	rest := args[1:]

	switch cmd {
	case "pack":
		os.Exit(cmdPack(rest))
	case "extract":
		os.Exit(cmdExtract(rest))
	case "inspect":
		os.Exit(cmdInspect(rest))
	case "validate":
		os.Exit(cmdValidate(rest))
	case "search":
		os.Exit(cmdSearch(rest))
	case "associate":
		os.Exit(cmdAssociate(rest))
	case "version", "--version", "-v":
		printVersion()
	case "help", "--help", "-h":
		fmt.Print(usage)
	default:
		fmt.Fprintf(os.Stderr, "unknown command: %s\n\n%s", cmd, usage)
		os.Exit(64)
	}
}

// printVersion reports the CLI build version (ldflags-injected on releases,
// "-dev" otherwise), the SDK package version, the spec version, and, when the
// build was stamped by the release pipeline, the commit and build date.
func printVersion() {
	fmt.Printf("cv %s (sdk %s, spec %s)\n", version, cv.Version, cv.SpecVersion)
	if commit != "" && commit != "unknown" {
		fmt.Printf("commit: %s\n", commit)
	}
	if date != "" {
		fmt.Printf("built:  %s\n", date)
	}
}
