package main

import (
	"fmt"
	"shipme-invoice/internal/svc/invoicesvc"
)

func main() {
	err := invoicesvc.Generate()
	if err != nil {
		fmt.Println("Failed to generate invoice:", err)
	}
}
