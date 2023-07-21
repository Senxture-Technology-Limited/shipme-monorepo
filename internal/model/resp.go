package model

type Resp[T any] struct {
	Code RespCode `json:"code"`
	Body T        `json:"data"`
}

func EmptyResp(RespCode RespCode) Resp[map[string]interface{}] {
	return Resp[map[string]interface{}]{
		Code: RespCode,
		Body: map[string]interface{}{},
	}
}
