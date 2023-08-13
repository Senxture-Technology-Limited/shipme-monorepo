package model

import "net/http"

type RespCode struct {
	Code     string
	Message  string
	HTTPCode int
}

// Code structure: {project}{module}{error_code}
// e.g. AA00000 => AA is project, 000 is module, 00 is error_code

const (
	ProjectCommon = "00"
	ProjectCode   = "AA"
)

const (
	ModuleCommon   = "000"
	ModuleCustomer = "001"
)

var (
	// Common
	RespCodeSuccess    = RespCode{Code: ProjectCommon + ModuleCommon + "00", Message: "Success", HTTPCode: http.StatusOK}
	RespCodeUnexpected = RespCode{Code: ProjectCommon + ModuleCommon + "01", Message: "Unexpected Error", HTTPCode: http.StatusInternalServerError}
	RespCodeInvalidReq = RespCode{Code: ProjectCommon + ModuleCommon + "02", Message: "Invalid Request", HTTPCode: http.StatusBadRequest}
	RespCodeUnauthed   = RespCode{Code: ProjectCommon + ModuleCommon + "03", Message: "Unauthenticated", HTTPCode: http.StatusUnauthorized}

	// Customer
	RespCodeCustomerNotFound = RespCode{Code: ProjectCode + ModuleCustomer + "01", Message: "Customer Not Found", HTTPCode: http.StatusBadRequest}
	RespCodeCustomerExisted  = RespCode{Code: ProjectCode + ModuleCustomer + "02", Message: "Customer Existed", HTTPCode: http.StatusBadRequest}
)
