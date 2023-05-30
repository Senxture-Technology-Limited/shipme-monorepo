package main

import (
	"fmt"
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
	err := customersvc.SetUp("./assets/config/customer.xlsx")
	if err != nil {
		panic(err)
	}

	err = fuelsvc.Setup("./assets/config/fuel.xlsx")
	if err != nil {
		panic(err)
	}
}
