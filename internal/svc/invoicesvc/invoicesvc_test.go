package invoicesvc

import "testing"

func TestRoundBillableWeight(t *testing.T) {
	tests := []struct {
		name   string
		weight float64
		want   float64
	}{
		{name: "zero", weight: 0, want: 0},
		{name: "below half kilo", weight: 0.1, want: 0.5},
		{name: "exact half kilo", weight: 0.5, want: 0.5},
		{name: "round up to next half kilo", weight: 0.6, want: 1},
		{name: "exact twenty kilos", weight: 20, want: 20},
		{name: "round up to twenty point five", weight: 20.1, want: 20.5},
		{name: "exact twenty point five", weight: 20.5, want: 20.5},
		{name: "above twenty point five rounds to whole kilo", weight: 20.6, want: 21},
		{name: "large weight rounds to whole kilo", weight: 21.1, want: 22},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := roundBillableWeight(tt.weight)
			if got != tt.want {
				t.Fatalf("roundBillableWeight(%v) = %v, want %v", tt.weight, got, tt.want)
			}
		})
	}
}
