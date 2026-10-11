package api

import (
	"encoding/json"
	"fmt"
	"testing"
)

func TestUserIDAcceptsNumberAndString(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{name: "number", body: `{"id":42}`},
		{name: "string", body: `{"id":"42"}`},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			var user User
			if err := json.Unmarshal([]byte(tt.body), &user); err != nil {
				t.Fatalf("json.Unmarshal() error = %v", err)
			}
			if got := fmt.Sprint(user.ID); got != "42" {
				t.Fatalf("user.ID = %q, want %q", got, "42")
			}
		})
	}
}
