package api

import (
	"net/http"
	"shipme-go/internal/constant"
	"shipme-go/internal/model"
	"encoding/json"

	"github.com/gin-gonic/gin"
	"github.com/go-resty/resty/v2"
)

const (
	CtxKeyUserID = "user_id"
)


type User struct {
	Userid string `json:"id"`
}


// Reference tutorial: https://gobyexample.com/functions, https://gobyexample.com/methods, https://gobyexample.com/generics
// !* What is meant by middleware in detail? middle and common layer between frontend and backend
// !* What is the use of RequireJWT? How to read the function row (what's the parameters, what's the return type and how to call?)

// Steps: (1) Post /api/auth/local endpoint to get the jwt value, then use this value in the GET header to /api/auth/local endpoint, 

// !* In Postman, how to set parameters? Set in Postman environment and select from Postman environemnt
// !* What's the sample return value and which field need to extract? Call /api/users/me using the jwt token
// !* Is c.GetHeader(..) getting client to Go server requests header? Yes, it gets specific value from the key-value dictionary
// !* How users can trigger this function from the webpage? Refer to root.go, the endpoint is /api/user/v1/invoice/generate
// !* Why need to filter away the header length is less than constant.HTTPSchemaBearer? constant variables are in http.go file
// !* For task part 1, is it basically extract a value to {{url}}/api/users/me Postman endpoint using go resty, extract a particular key-value, and put it into isAuthed variable? Yes, using the frontend Auth bearer value, call the /api/users/me endpoint, then extract the id value
// !* How to call api.AuthURL using go resty? It's an env var for Go, which has to be set in computer user .env file, Sample call: resty.New().R().Get("localhost:1337/api/users/me")
// !* For task part 2, do I need to change CtxKeyUserID value in the const part? Do I also need to extract userID from the {{url}}/api/users/me Postman endpoint? Yes, the userID would be extracted in part 1 api call
// !* How to perform testing to this script? This includes unit testing (just this function by passing parameters) and full testing (entering the website to test)

//git checkout -b <name>
/*
Examples of repo name directory
feat = feature
fix = bug hotflix
style = comment / code style / variable name
chore = devops
*/

func (api *API) RequireJWT(c *gin.Context) {

	// Get the key-value HTTPHeaderAuthorization from frontend
	// !* Will there be no Authorization key from the frontend? and will there be fatal error if there is no Authorization key (if so, how to handle)?
	authHeader := c.GetHeader(constant.HTTPHeaderAuthorization)
	
	// If the client header Authorization value is smaller than the pre-defined HTTPSchemaBearer variable value, then send error message
	if len(authHeader) <= len(constant.HTTPSchemaBearer) {
		c.AbortWithStatusJSON(http.StatusUnauthorized, model.EmptyResp(model.RespCodeUnauthed))
		return
	}

	// TODO (XS-3): verify JWT with strapi
	// can use go resty to call with api.AuthURL
	// Using the client Authorization header, call the strapi api endpoint /api/users/me
	resp, _ := resty.New().R().SetHeader("Authorization",authHeader).Get(api.AuthURL + "/api/users/me")
	
	// Assign variable isAuthed as true if status code is 200, else false
	isAuthed := true
	if resp.StatusCode() != 200 {
		isAuthed = false
	}
	if !isAuthed {
		c.AbortWithStatusJSON(http.StatusUnauthorized, model.EmptyResp(model.RespCodeUnauthed))
		return
	}

	// TODO (XS-3): c.Set(CtxKeyUserID, userID)
	user := User{}
	json.Unmarshal(resp.Body(), &user)
	c.Set(CtxKeyUserID, user.Userid)
	c.Next()
}
