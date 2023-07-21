package api

import (
	"encoding/json"
	"fmt"
	"net/http"
	"shipme-go/internal/constant"
	"shipme-go/internal/model"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/go-resty/resty/v2"
)

const (
	CtxKeyUserID = "user_id"
)

// TODO: move to model in the future
type User struct {
	ID int `json:"id"`
}

func (api *API) RequireJWT(c *gin.Context) {
	// Get the "Authorization" header from request
	authHeader := c.GetHeader(constant.HTTPHeaderAuthorization)
	authHeaderSet := strings.Split(authHeader, " ")
	if len(authHeaderSet) != 2 || authHeaderSet[0] != constant.HTTPSchemaBearer { // Invalid authorization header
		c.AbortWithStatusJSON(http.StatusUnauthorized, model.EmptyResp(model.RespCodeUnauthed))
		return
	}

	// Call auth url to validate jwt
	resp, err := resty.New().R().SetHeader("Authorization", authHeader).Get(api.AuthURL)
	if err != nil {
		fmt.Printf("Unable to call api.AuthURL: %v\n", err)
		c.AbortWithStatusJSON(http.StatusInternalServerError, model.EmptyResp(model.RespCodeUnexpected))
		return
	}

	// If not 200, then not authed
	isAuthed := resp.StatusCode() == 200
	if !isAuthed {
		c.AbortWithStatusJSON(http.StatusUnauthorized, model.EmptyResp(model.RespCodeUnauthed))
		return
	}

	// parse response from auth url
	user := User{}
	err = json.Unmarshal(resp.Body(), &user)
	if err != nil {
		fmt.Printf("Unable to unmarshal resp.Body(): %v\n", err)
		c.AbortWithStatusJSON(http.StatusInternalServerError, model.EmptyResp(model.RespCodeUnexpected))
		return
	}

	// request authed successfully
	c.Set(CtxKeyUserID, user.ID)
	c.Next()
}
