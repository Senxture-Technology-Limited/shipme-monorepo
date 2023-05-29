package main

import (
	"fmt"
	"os"
	"os/exec"
	"runtime"
	"shipme-invoice/internal/svc/invoicesvc"
)

func main() {
	failed, err := invoicesvc.Generate()
	if err != nil {
		fmt.Println("Failed to generate invoice:", err)
	}
	if len(failed) > 0 {
		fmt.Println("Failed to generate invoice for the following files:")
		for _, filePath := range failed {
			fmt.Println(">", filePath)
		}
	}
}

// TODO: not used
func openBrowser(url string) error {
	var cmd *exec.Cmd

	goos := runtime.GOOS
	switch goos {
	case "windows":
		cmd = exec.Command("cmd", "/c", "start", url)
	case "darwin":
		cmd = exec.Command("open", url)
	case "linux":
		cmd = exec.Command("xdg-open", url)
	default:
		return os.ErrNotExist
	}

	return cmd.Start()
}
