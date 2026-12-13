package api

import (
	"shipme-go/internal/model"
	"shipme-go/internal/svc/customersvc"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/go-playground/validator/v10"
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

	svc := customersvc.New(api.goDB, api.log)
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
		if _, ok := err.(*validator.InvalidValidationError); ok {
			api.ReturnError(c, model.RespCodeInvalidReq)
			return
		}

		errList := []string{}
		for _, validationErr := range err.(validator.ValidationErrors) {
			field := strings.ToLower(validationErr.StructField())
			if strings.Contains(field, "address") {
				errList = append(errList, "address")
			} else if strings.Contains(field, "contact") {
				errList = append(errList, "contact (name, email, phone)")
			} else if strings.Contains(field, "register") {
				errList = append(errList, "open acc date")
			} else {
				errList = append(errList, validationErr.StructField())
			}
		}

		api.ReturnError(c, model.RespCodeInvalidReq, errList...)
		return
	}

	svc := customersvc.New(api.goDB, api.log)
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

	svc := customersvc.New(api.goDB, api.log)
	result, err := svc.ListCustomer(c, req)
	if err != nil {
		api.log.Error("customersvc.ListCustomer error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}

func (api *API) HandleCustomerGetByID(c *gin.Context) {
	customerID := c.Param("id")
	if customerID == "" {
		api.ReturnError(c, model.RespCodeInvalidReq)
		return
	}

	result, err := customersvc.New(api.goDB, api.log).GetCustomerByID(c, customerID)
	if err != nil {
		api.log.Error("customersvc.GetCustomerByID error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}

func (api *API) HandleCustomerGet(c *gin.Context) {
	var req model.CustomerQueryReq
	err := c.ShouldBindQuery(&req)
	if err != nil {
		api.ReturnError(c, model.RespCodeInvalidReq)
		return
	}
	err = api.validate.Struct(&req)
	if err != nil {
		api.ReturnError(c, model.RespCodeInvalidReq)
		return
	}

	svc := customersvc.New(api.goDB, api.log)
	result, err := svc.GetCustomer(c, req)
	if err != nil {
		api.log.Error("customersvc.GetCustomer error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}

func (api *API) HandleCustomerUpdate(c *gin.Context) {
	var req model.CustomerUpdateReq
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

	svc := customersvc.New(api.goDB, api.log)
	result, err := svc.UpdateCustomer(c, req)
	if err != nil {
		api.log.Error("customersvc.UpdateCustomer error: %w", err)
		api.ReturnError(c, model.RespCodeUnexpected)
		return
	}

	api.Return(c, result)
}
