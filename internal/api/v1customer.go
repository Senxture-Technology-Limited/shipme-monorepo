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

	svc := customersvc.New(api.db, api.log)
	result, err := svc.CreateCustomer(c, req)
	if err != nil {
		api.log.Error("customersvc.CreateCustomer error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}

func (api *API) HandleCustomerBatchCreate(c *gin.Context) {
	var req model.CustomerBatchCreationReq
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

	svc := customersvc.New(api.db, api.log)
	result, err := svc.BatchCreateCustomer(c, req)
	if err != nil {
		api.log.Error("customersvc.CreateCustomer error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}

func (api *API) HandleCustomerList(c *gin.Context) {
	var req model.CustomerListReq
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

	svc := customersvc.New(api.db, api.log)
	result, err := svc.ListCustomer(c, req)
	if err != nil {
		api.log.Error("customersvc.ListCustomer error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}
