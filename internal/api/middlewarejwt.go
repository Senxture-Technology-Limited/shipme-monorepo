package api

import (
	"encoding/json"
	"log"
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
		log.Println("omg", authHeaderSet)
		api.ReturnError(c, model.RespCodeUnauthed)
		return
	}

	// Call auth url to validate jwt
	resp, err := resty.New().R().SetHeader("Authorization", authHeader).Get(api.AuthURL)
	if err != nil {
		api.log.Error("Unable to call api.AuthURL: %v", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	// If not 200, then not authed
	isAuthed := resp.StatusCode() == 200
	if !isAuthed {
		log.Println("omg", resp, resp.StatusCode())
		api.ReturnError(c, model.RespCodeUnauthed)
		return
	}

	// parse response from auth url
	user := User{}
	err = json.Unmarshal(resp.Body(), &user)
	if err != nil {
		api.log.Error("Unable to unmarshal resp.Body(): %v", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	// request authed successfully
	c.Set(CtxKeyUserID, user.ID)
	c.Next()
}
