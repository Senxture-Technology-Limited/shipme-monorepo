package main

import (
	"fmt"
	"os"
	"path/filepath"
	"shipme-invoice/internal/svc/customersvc"
	"shipme-invoice/internal/svc/fuelsvc"
	"shipme-invoice/internal/svc/invoicesvc"
)

func main() {
	MustSetup()

	err := invoicesvc.Generate()
	if err != nil {
		fmt.Println("Failed to generate invoice:", err)
	}
}

func MustSetup() {
	exePath, err := os.Executable()
	if err != nil {
		panic(err)
	}

	exeDir := filepath.Dir(exePath)

	invoicesvc.Setup(exeDir)

	err = customersvc.SetUp(exeDir + "/assets/config/customer.xlsx")
	if err != nil {
		panic(err)
	}

	err = fuelsvc.Setup(exeDir + "/assets/config/fuel.xlsx")
	if err != nil {
		panic(err)
	}
}
