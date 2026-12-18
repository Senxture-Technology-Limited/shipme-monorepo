package api

import (
	"os"

	"github.com/gin-gonic/gin"
)

func (api *API) HandleHealthCheck(c *gin.Context) {
	api.ReturnSuccess(c, nil)
}

func (api *API) HandleVersion(c *gin.Context) {
	version := os.Getenv("BUILD_COMMIT")
	if version == "" {
		version = "unknown"
	}
	builtAt := os.Getenv("BUILD_TIME")
	if builtAt == "" {
		builtAt = "unknown"
	}
	api.ReturnSuccess(c, gin.H{
		"service": "shipme-go",
		"version": version,
		"builtAt": builtAt,
	})
}
