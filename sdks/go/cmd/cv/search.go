package main

import (
	"errors"
	"fmt"
	"os"
	"strconv"
	"strings"

	cv "github.com/cvfile/cv/sdks/go/cv"
)

const (
	searchUsage   = `usage: cv search <file.cv> "<query>" [--k 5] [--model BAAI/bge-m3]`
	previewLength = 80
)

type searchArgs struct {
	path, query, model string
	k                  int
}

// cmdSearch embeds the query in the model space of the file and prints the
// closest chunks.
func cmdSearch(args []string) int {
	opts, err := parseSearchArgs(args)
	if err != nil {
		fmt.Fprintf(os.Stderr, "search: %v\n", err)
		return 64
	}
	data, err := os.ReadFile(opts.path)
	if err != nil {
		fmt.Fprintf(os.Stderr, "read %s: %v\n", opts.path, err)
		return 66
	}
	raw, err := cv.ExtractEmbeddings(data)
	if err != nil {
		fmt.Fprintf(os.Stderr, "extract embeddings: %v\n", err)
		return 65
	}
	if len(raw) == 0 {
		fmt.Fprintln(os.Stderr, "search: this .cv has no embeddings.cbor payload")
		return 66
	}
	hits, err := searchEmbeddings(raw, opts)
	if err != nil {
		fmt.Fprintf(os.Stderr, "search: %v\n", err)
		return 65
	}
	markdown, _ := cv.ExtractMarkdown(data, "")
	for i, hit := range hits {
		fmt.Printf("%d. %-20s score=%.4f  %s\n", i+1, hit.ChunkID, hit.Score, preview(markdown, hit))
	}
	return 0
}

func parseSearchArgs(args []string) (searchArgs, error) {
	if len(args) < 2 {
		return searchArgs{}, errors.New(searchUsage)
	}
	opts := searchArgs{path: args[0], query: args[1], k: 5}
	flags := args[2:]
	for i := 0; i < len(flags); i += 2 {
		if i+1 == len(flags) {
			return opts, fmt.Errorf("flag %q needs a value", flags[i])
		}
		switch flags[i] {
		case "--k":
			k, err := strconv.Atoi(flags[i+1])
			if err != nil || k < 1 {
				return opts, fmt.Errorf("--k takes a whole number from 1, got %q", flags[i+1])
			}
			opts.k = k
		case "--model":
			opts.model = flags[i+1]
		default:
			return opts, fmt.Errorf("unknown flag %q", flags[i])
		}
	}
	return opts, nil
}

func searchEmbeddings(raw []byte, opts searchArgs) ([]cv.SearchHit, error) {
	payload, err := cv.DecodeEmbeddings(raw)
	if err != nil {
		return nil, fmt.Errorf("decode embeddings: %w", err)
	}
	model, err := pickModel(payload, opts.model)
	if err != nil {
		return nil, err
	}
	client, err := cv.NewHuggingFaceClient(model, "")
	if err != nil {
		return nil, err
	}
	matrix, err := client.EmbedTexts([]string{opts.query})
	if err != nil {
		return nil, fmt.Errorf("embed query: %w", err)
	}
	return cv.SearchSemantic(payload, matrix[0], cv.SearchOptions{Model: model, K: opts.k})
}

// pickModel returns the model of the space to query: the requested one, or the first of the file.
func pickModel(payload *cv.EmbeddingsPayload, requested string) (string, error) {
	if requested == "" {
		return payload.Spaces[0].Model, nil
	}
	for _, space := range payload.Spaces {
		if space.Model == requested {
			return requested, nil
		}
	}
	return "", fmt.Errorf("no space matches model %q", requested)
}

// preview is the start of a chunk on one line. Offsets are UTF-8 bytes; the cut falls between characters.
func preview(markdown string, hit cv.SearchHit) string {
	end := hit.TextOffset + hit.TextLength
	if end > len(markdown) {
		return ""
	}
	text := []rune(strings.Join(strings.Fields(markdown[hit.TextOffset:end]), " "))
	if len(text) > previewLength {
		return string(text[:previewLength-3]) + "..."
	}
	return string(text)
}
