package route

import (
	"shipme-invoice/internal/middleware"
	v1 "shipme-invoice/internal/route/v1"

	"github.com/gin-gonic/gin"
)

func GetRouter() (router *gin.Engine) {
	router = gin.Default()
	router.Use(middleware.HandleCors)

	v1.RegisterRoute(router)

	return router
}
