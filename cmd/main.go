package main

import (
	"os"
	"shipme-go/internal/api"
	"shipme-go/internal/constant"
	"shipme-go/internal/dao"
	"shipme-go/internal/svc/invoicesvc"
)

func main() {
	MustSetup()

	// setup database access object
	dao, err := dao.New(dao.Config{
		DbType:   constant.DbType(os.Getenv("SHIPME_DB_TYPE")),
		DbSource: os.Getenv("SHIPME_DB_SOURCE"),
	})
	if err != nil {
		panic(err)
	}

	// setup router
	router := api.NewAPI(dao).GetRouter()
	err = router.Run(":1357")
	if err != nil {
		panic(err)
	}

	// TODO: consider graceful shutdown
}

func MustSetup() {
	invoicesvc.Setup("./")
}
