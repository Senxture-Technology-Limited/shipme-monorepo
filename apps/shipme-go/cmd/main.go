package main

import (
	"fmt"
	"os"
	"shipme-go/internal/api"
	"shipme-go/internal/constant/enum"
	"shipme-go/internal/dao"
	"shipme-go/internal/svc/invoicesvc"
)

func main() {
	MustSetup()

	strapiDbType := getDbType("SHIPME_STRAPI_DB_TYPE")
	goDbType := getDbType("SHIPME_GO_DB_TYPE")

	// setup database access object
	strapiDAO, err := dao.New(dao.Config{
		DbType:   strapiDbType,
		DbSource: os.Getenv("SHIPME_STRAPI_DB_SOURCE"),
	})
	if err != nil {
		panic(err)
	}

	goDAO, err := dao.New(dao.Config{
		DbType:   goDbType,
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

func getDbType(envName string) enum.DbType {
	value := os.Getenv(envName)
	if value == "" {
		value = os.Getenv("SHIPME_DB_TYPE")
	}

	dbType := enum.DbType(value)
	if !dbType.IsValid() {
		panic(fmt.Sprintf("invalid db type for %s: %s", envName, dbType))
	}

	return dbType
}

func MustSetup() {
	invoicesvc.Setup("./")
}
