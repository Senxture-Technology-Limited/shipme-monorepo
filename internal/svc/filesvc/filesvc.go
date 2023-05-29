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
		fmt.Println("Failed to open source file:", err)
		return
	}
	defer sourceFile.Close()

	// Create the destination file
	destinationFile, err := os.Create(destinationPath)
	if err != nil {
		fmt.Println("Failed to create destination file:", err)
		return
	}
	defer destinationFile.Close()

	// Copy the contents from the source file to the destination file
	_, err = io.Copy(destinationFile, sourceFile)
	if err != nil {
		fmt.Println("Failed to copy file:", err)
		return
	}

	fmt.Println("File copied successfully!")
	return
}
