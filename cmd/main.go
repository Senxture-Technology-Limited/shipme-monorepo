package main

import (
	"os"
	"shipme-go/internal/api"
	"shipme-go/internal/constant/enum"
	"shipme-go/internal/dao"
	"shipme-go/internal/svc/invoicesvc"
)

func main() {
	MustSetup()

	dbType := enum.DbType(os.Getenv("SHIPME_DB_TYPE"))
	if !dbType.IsValid() {
		panic("invalid db type: " + dbType)
	}

	// setup database access object
	strapiDAO, err := dao.New(dao.Config{
		DbType:   dbType,
		DbSource: os.Getenv("SHIPME_STRAPI_DB_SOURCE"),
	})
	if err != nil {
		panic(err)
	}

	goDAO, err := dao.New(dao.Config{
		DbType:   dbType,
		DbSource: os.Getenv("SHIPME_GO_DB_SOURCE"),
	})
	if err != nil {
		panic(err)
	}

	// setup router
	router := api.NewAPI(strapiDAO, goDAO).GetRouter()
	err = router.Run(":1357")
	if err != nil {
		panic(err)
	}

	// TODO: consider graceful shutdown
}

func MustSetup() {
	invoicesvc.Setup("./")
}
