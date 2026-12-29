package filetype

import (
	"errors"
	"os/exec"
	"regexp"
)

const (
	extensionKey  = `HKCU\Software\Classes\.cv`
	pdfUserChoice = `HKCU\Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\.pdf\UserChoice`
	pdfDefault    = `HKCR\.pdf`
)

var registryString = regexp.MustCompile(`REG_SZ\s+(\S.*?)\s*[\r\n]`)

// pdfProgID names the program class that opens .pdf files for this user: the user's choice, else the default of
// the machine.
func pdfProgID() (string, error) {
	for _, query := range [][]string{
		{"query", pdfUserChoice, "/v", "ProgId"},
		{"query", pdfDefault, "/ve"},
	} {
		out, err := exec.Command("reg", query...).Output()
		if err != nil {
			continue
		}
		if match := registryString.FindSubmatch(out); match != nil {
			return string(match[1]), nil
		}
	}
	return "", errors.New("no program opens .pdf files on this account; choose one in Settings, Default apps")
}

// register gives .cv the program class of .pdf. The content type is application/pdf because browsers that open
// local files read it to choose their PDF viewer.
func register() error {
	progID, err := pdfProgID()
	if err != nil {
		return err
	}
	for _, value := range [][]string{
		{"/ve", "/d", progID},
		{"/v", "Content Type", "/d", "application/pdf"},
		{"/v", "PerceivedType", "/d", "document"},
	} {
		if err := run("reg", append([]string{"add", extensionKey, "/f"}, value...)...); err != nil {
			return err
		}
	}
	return nil
}

func unregister() error {
	if exec.Command("reg", "query", extensionKey).Run() != nil {
		return nil
	}
	return run("reg", "delete", extensionKey, "/f")
}
