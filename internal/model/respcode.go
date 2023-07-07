package model

type RespCode struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// Code structure: {project}{module}{error_code}
// e.g. AA00000 => AA is project, 000 is module, 00 is error_code

const (
	ProjectCode = "AA"
)

const (
	ModuleCommon = "000"
)

var (
	// Common
	RespCodeSuccess    = RespCode{Code: ProjectCode + ModuleCommon + "00", Message: "Success"}
	RespCodeUnexpected = RespCode{Code: ProjectCode + ModuleCommon + "01", Message: "Unexpected Error"}
	RespCodeInvalidReq = RespCode{Code: ProjectCode + ModuleCommon + "02", Message: "Invalid Request"}
	RespCodeUnauthed   = RespCode{Code: ProjectCode + ModuleCommon + "03", Message: "Unauthenticated"}
)
