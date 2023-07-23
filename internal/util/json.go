package util

import "encoding/json"

func StructToJsonMap(obj any) map[string]interface{} {
	jsonMap := map[string]interface{}{}
	jsonBytes, _ := json.Marshal(obj)
	json.Unmarshal(jsonBytes, &jsonMap)
	return jsonMap
}
