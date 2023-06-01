package v1

import (
	"shipme-invoice/internal/route/v1/invoice"

	"github.com/gin-gonic/gin"
)

// RegisterRoute register all routes
func RegisterRoute(router *gin.Engine) {
	v1 := router.Group("/api/v1")
	{
		// TODO v1.Use(middleware.RequireJWT)

		v1.POST("/invoice/generate", invoice.HandleInvoiceGeneration)
	}
}
