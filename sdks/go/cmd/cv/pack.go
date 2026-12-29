package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"

	cv "github.com/cvfile/cv/sdks/go/cv"
)

// packFlags holds the flags of cv pack, which mirror cv.PackInput.
type packFlags struct {
	pdf, markdown, html, json, embeddings, lang, primary, out string
}

// cmdPack reads an input PDF plus one or more text representations and writes a
// .cv to --out. Exit codes follow the rest of the CLI: 64 usage error, 66
// file-read error, 65 pack failure, 1 write failure.
func cmdPack(args []string) int {
	flags, err := parsePackFlags(args)
	if err != nil {
		fmt.Fprintf(os.Stderr, "pack: %v\n", err)
		return 64
	}
	in, code, err := flags.input()
	if err != nil {
		fmt.Fprintf(os.Stderr, "pack: %v\n", err)
		return code
	}
	out, err := cv.Pack(in)
	if err != nil {
		fmt.Fprintf(os.Stderr, "pack: %v\n", err)
		return 65
	}
	if err := os.WriteFile(flags.out, out, 0o644); err != nil {
		fmt.Fprintf(os.Stderr, "write %s: %v\n", flags.out, err)
		return 1
	}
	fmt.Fprintf(os.Stderr, "packed %d bytes to %s\n", len(out), flags.out)
	return 0
}

func parsePackFlags(args []string) (packFlags, error) {
	var f packFlags
	targets := map[string]*string{
		"--pdf": &f.pdf, "--md": &f.markdown, "--markdown": &f.markdown, "--html": &f.html, "--json": &f.json,
		"--embeddings": &f.embeddings, "--lang": &f.lang, "--primary": &f.primary, "-o": &f.out, "--out": &f.out,
	}
	for i := 0; i < len(args); i += 2 {
		target, known := targets[args[i]]
		if !known {
			return f, fmt.Errorf("unknown flag %q", args[i])
		}
		if i+1 == len(args) {
			return f, fmt.Errorf("flag %q needs a value", args[i])
		}
		*target = args[i+1]
	}
	switch {
	case f.pdf == "":
		return f, errors.New("--pdf <file.pdf> is required")
	case f.out == "":
		return f, errors.New("-o/--out <file.cv> is required")
	case f.markdown == "" && f.html == "" && f.json == "":
		return f, errors.New("at least one of --md / --html / --json is required")
	}
	return f, nil
}

// input reads the files the flags name. On an error it also returns the exit code.
func (f packFlags) input() (cv.PackInput, int, error) {
	in := cv.PackInput{Metadata: cv.Metadata{PrimaryLanguage: f.lang, PrimaryPayload: f.primary}}
	var rawJSON []byte
	for _, file := range []struct {
		path string
		dst  *[]byte
	}{
		{f.pdf, &in.PDF},
		{f.markdown, &in.Markdown},
		{f.html, &in.HTML},
		{f.embeddings, &in.Embeddings},
		{f.json, &rawJSON},
	} {
		if file.path == "" {
			continue
		}
		b, err := os.ReadFile(file.path)
		if err != nil {
			return in, 66, err
		}
		*file.dst = b
	}
	if f.json != "" {
		if err := json.Unmarshal(rawJSON, &in.JSON); err != nil {
			return in, 65, fmt.Errorf("%s is not valid JSON: %w", f.json, err)
		}
	}
	return in, 0, nil
}
