package api

import "github.com/gin-gonic/gin"

func (api *API) HandleHealthCheck(c *gin.Context) {
	api.ReturnSuccess(c, nil)
}
