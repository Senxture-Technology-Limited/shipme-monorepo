package api

import (
	"os"

	"github.com/gin-gonic/gin"
)

type API struct {
	AuthURL string
}

func NewAPI() *API {
	// TODO: get config from secret manager, and use viper

	return &API{
		AuthURL: os.Getenv("SHIPME_GO_LOGIN_URL"),
	}
}

func (api *API) GetRouter() (router *gin.Engine) {
	router = gin.Default()
	router.Use(api.HandleCors)

	apiUserV1 := router.Group("/api/user/v1")
	{
		apiUserV1.Use(api.RequireJWT)
		apiUserV1.POST("/invoice/generate", api.HandleV1PostInvoiceGenerate)
	}

	return router
}
