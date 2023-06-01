package middleware

import (
	"net/http"

	"github.com/gin-gonic/gin"
)

func HandleCors(c *gin.Context) {
	c.Writer.Header().Add("Access-Control-Allow-Origin", "*") // TODO: shall move to environment variable
	c.Writer.Header().Set("Access-Control-Allow-Credentials", "true")
	c.Writer.Header().Set("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")
	c.Writer.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")

	if c.Request.Method == "OPTIONS" {
		c.AbortWithStatus(http.StatusNoContent) // 204
		return
	}

	c.Next()
}
