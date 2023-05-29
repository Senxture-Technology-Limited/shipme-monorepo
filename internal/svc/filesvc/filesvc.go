package filesvc

import (
	"fmt"
	"io"
	"os"
)

func Copy(sourcePath, destinationPath string) (err error) {
	// Open the source file for reading
	sourceFile, err := os.Open(sourcePath)
	if err != nil {
		return fmt.Errorf("read source file (%s): %w", sourcePath, err)
	}
	defer sourceFile.Close()

	// Create the destination file
	destinationFile, err := os.Create(destinationPath)
	if err != nil {
		return fmt.Errorf("create destination file (%s): %w", destinationPath, err)
	}
	defer destinationFile.Close()

	// Copy the contents from the source file to the destination file
	_, err = io.Copy(destinationFile, sourceFile)
	if err != nil {
		return fmt.Errorf("copy file from (%s) to (%s): %w", sourcePath, destinationPath, err)
	}

	return nil
}
