package main

import (
	"shipme-go/internal/api"
	"shipme-go/internal/svc/invoicesvc"
)

func main() {
	MustSetup()

	// setup router
	router := api.NewAPI().GetRouter()
	err := router.Run(":1357")
	if err != nil {
		panic(err)
	}
}

func MustSetup() {
	invoicesvc.Setup("./")
}
