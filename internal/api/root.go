package api

import (
	"os"
	"shipme-go/internal/dao"

	"github.com/gin-gonic/gin"
)

type API struct {
	AuthURL string
	db      dao.Dao
}

func NewAPI(dao dao.Dao) *API {
	// TODO: get config from secret manager, and use viper

	return &API{
		AuthURL: os.Getenv("SHIPME_GO_LOGIN_URL"),
		db:      dao,
	}
}


func (api *API) GetRouter() (router *gin.Engine) {
	router = gin.Default()
	router.Use(api.HandleCors)


	apiUserV1 := router.Group("/api/user/v1")
	
	{

		apiUserV1.Use(api.RequireJWT)
		// /api/user/v1/invoice/generate
		apiUserV1.POST("/invoice/generate", api.HandleV1PostInvoiceGenerate)
		// /api/user/v1/invoice/generate2
		//apiUserV1.POST("/invoice/generate2", api.HandleV1PostInvoiceGenerate)
	}

	return router
}
