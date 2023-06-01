package main

import (
	"shipme-invoice/internal/route"
	"shipme-invoice/internal/svc/invoicesvc"
)

func main() {
	MustSetup()

	// setup router
	router := route.GetRouter()
	err := router.Run()
	if err != nil {
		panic(err)
	}
}

func MustSetup() {
	invoicesvc.Setup("./")
}
