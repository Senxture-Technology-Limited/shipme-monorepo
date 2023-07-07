package api

import (
	"os"
	"shipme-go/internal/api/middleware"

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
	router.Use(middleware.HandleCors("http://localhost:3000, http://shipmehk.com, http://test.shipmehk.com")) // TODO: shall move to environment variable

	apiUserV1 := router.Group("/api/user/v1")
	{
		apiUserV1.Use(middleware.RequireJWT(api.AuthURL))
		apiUserV1.POST("/invoice/generate", api.HandleV1PostInvoiceGenerate)
	}

	return router
}
