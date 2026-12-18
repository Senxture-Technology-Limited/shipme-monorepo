package api

import (
	"net/http"
	"os"
	"shipme-go/internal/dao"
	"shipme-go/internal/model"
	"shipme-go/internal/util"
	"shipme-go/internal/util/logger"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
)

type API struct {
	AuthURL  string
	strapiDB dao.Connection
	goDB     dao.Connection
	validate validator.Validate
	log      logger.Logger
}

func NewAPI(strapiDAO dao.Connection, goDAO dao.Connection) *API {
	// TODO: get config from secret manager, and use viper

	return &API{
		AuthURL:  os.Getenv("SHIPME_GO_LOGIN_URL"),
		strapiDB: strapiDAO,
		goDB:     goDAO,
		validate: *validator.New(),
		log:      logger.New(),
	}
}

func (api *API) GetRouter() (router *gin.Engine) {
	router = gin.Default()
	router.Use(api.HandleCors)

	router.GET("/", api.HandleHealthCheck)
	router.GET("/version", api.HandleVersion)

	apiUserV1 := router.Group("/api/user/v1")
	{
		apiUserV1.Use(api.RequireJWT)
		apiUserV1.POST("/invoice/generate", api.HandleV1PostInvoiceGenerate)

		apiUserV1.POST("/customer/create", api.HandleCustomerCreate)
		apiUserV1.POST("/customer/batch-create", api.HandleCustomerBatchCreate)
		apiUserV1.POST("/customer/list", api.HandleCustomerList)
		apiUserV1.POST("/customer/update", api.HandleCustomerUpdate)
		apiUserV1.GET("/customer/get/:id", api.HandleCustomerGetByID)
		apiUserV1.GET("/customer/get", api.HandleCustomerGet)
	}

	return router
}

func (api *API) Return(c *gin.Context, result *model.Result) {
	if result == nil {
		api.log.Error("returning empty result")
		result = &model.Result{RespCode: model.RespCodeUnexpected}
	}

	respCode := result.RespCode
	resp := model.Resp{
		Code:      respCode.Code,
		Message:   respCode.Message,
		Data:      map[string]interface{}{},
		ErrorList: result.ErrorList,
	}

	if result.Data != nil {
		resp.Data = util.StructToJsonMap(result.Data)
	}

	if respCode.HTTPCode == 0 {
		api.log.Error("unexpected response code, respCode: %s", respCode)
		respCode.HTTPCode = http.StatusInternalServerError // Unexpected
	}

	c.AbortWithStatusJSON(respCode.HTTPCode, resp)
}

func (api *API) ReturnSuccess(c *gin.Context, data interface{}) {
	api.Return(c, &model.Result{RespCode: model.RespCodeSuccess, Data: data})
}

func (api *API) ReturnError(c *gin.Context, respCode model.RespCode, errList ...string) {
	api.Return(c, &model.Result{RespCode: respCode, ErrorList: errList})
}
