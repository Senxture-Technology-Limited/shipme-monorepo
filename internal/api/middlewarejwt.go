package api

import (
	"net/http"
	"shipme-go/internal/constant"
	"shipme-go/internal/model"

	"github.com/gin-gonic/gin"
)

const (
	CtxKeyUserUUID = "user_uuid"
)

func (api *API) RequireJWT(c *gin.Context) {
	authHeader := c.GetHeader(constant.HTTPHeaderAuthorization)
	if len(authHeader) <= len(constant.HTTPSchemaBearer) {
		c.AbortWithStatusJSON(http.StatusUnauthorized, model.EmptyResp(model.RespCodeUnauthed))
		return
	}

	// TODO (XS-3): verify JWT with strapi
	// can use go resty to call with api.AuthURL
	isAuthed := true
	if !isAuthed {
		c.AbortWithStatusJSON(http.StatusUnauthorized, model.EmptyResp(model.RespCodeUnauthed))
		return
	}

	// TODO (XS-3): c.Set(CtxKeyUserUUID, userUUID)
	c.Next()

}
