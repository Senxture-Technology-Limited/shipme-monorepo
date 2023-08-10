package api

import (
	"shipme-go/internal/model"
	"shipme-go/internal/svc/customersvc"

	"github.com/gin-gonic/gin"
)

func (api *API) HandleCustomerCreate(c *gin.Context) {
	var req model.CustomerCreationReq
	err := c.ShouldBindJSON(&req)
	if err != nil {
		api.ReturnError(c, model.RespCodeInvalidReq)
		return
	}
	err = api.validate.Struct(&req)
	if err != nil {
		api.ReturnError(c, model.RespCodeInvalidReq)
		return
	}

	svc := customersvc.New(api.db)
	result, err := svc.CreateOrUpdateCustomer(c, req)
	if err != nil {
		api.LogError("customersvc.CreateCustomer error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}

func (api *API) HandleCustomerBatchCreate(c *gin.Context) {

}
