package model

type Resp struct {
	Code      string                 `json:"code"`
	Message   string                 `json:"message"`
	Data      map[string]interface{} `json:"data"`
	ErrorList []Translation          `json:"error_list"`
}

type Translation struct {
	Key    string `json:"key"`    // exchange exact content by key
	Params string `json:"params"` // dynamic variable that applies to content exchanged by key
}
