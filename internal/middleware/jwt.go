package middleware

import (
	"net/http"
	"shipme-invoice/internal/constant"

	"github.com/gin-gonic/gin"
)

const (
	CtxKeyUserUUID = "user_uuid"
)

func RequireJWT(c *gin.Context) {
	authHeader := c.GetHeader(constant.HTTPHeaderAuthorization)
	if len(authHeader) <= len(constant.HTTPSchemaBearer) {
		c.AbortWithStatus(http.StatusUnauthorized) // 401
		return
	}

	// TODO verify JWT with strapi

	// TODO: c.Set(CtxKeyUserUUID, userUUID)
	c.Next()
}
