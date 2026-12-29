package main

import (
	"encoding/json"
	"fmt"
	"os"

	cv "github.com/cvfile/cv/sdks/go/cv"
)

func cmdInspect(args []string) int {
	if len(args) == 0 {
		fmt.Fprintln(os.Stderr, "inspect: missing <file.cv>")
		return 64
	}
	path := args[0]
	jsonOut := false
	for _, a := range args[1:] {
		if a == "--json" {
			jsonOut = true
		}
	}
	data, err := os.ReadFile(path)
	if err != nil {
		fmt.Fprintf(os.Stderr, "read %s: %v\n", path, err)
		return 66
	}
	meta, err := cv.Inspect(data)
	if err != nil {
		fmt.Fprintf(os.Stderr, "inspect: %v\n", err)
		return 65
	}
	if jsonOut {
		out, _ := json.MarshalIndent(meta, "", "  ")
		fmt.Println(string(out))
		return 0
	}
	printMetadata(meta)
	return 0
}

func printMetadata(meta *cv.Metadata) {
	fmt.Printf("cv:version       %s\n", meta.Version)
	fmt.Printf("primaryLanguage  %s\n", meta.PrimaryLanguage)
	fmt.Printf("primaryPayload   %s\n", meta.PrimaryPayload)
	if meta.Generator != "" {
		fmt.Printf("generator        %s\n", meta.Generator)
	}
	if !meta.Created.IsZero() {
		fmt.Printf("created          %s\n", meta.Created.Format("2006-01-02T15:04:05Z"))
	}
	if !meta.Modified.IsZero() {
		fmt.Printf("modified         %s\n", meta.Modified.Format("2006-01-02T15:04:05Z"))
	}
	fmt.Printf("alternates       %d\n", len(meta.Alternates))
	fmt.Printf("integrity items  %d\n", len(meta.IntegrityList))
	fmt.Printf("embeddings       %d\n", len(meta.Embeddings))
	for _, e := range meta.Embeddings {
		fmt.Printf("  - %s dim=%d metric=%s chunks=%d\n", e.Model, e.Dimension, e.Metric, e.Chunks)
	}
}
