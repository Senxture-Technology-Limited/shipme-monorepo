package invoicesvc

import (
	"shipme-go/internal/model"
	"testing"
)

func TestRoundBillableWeight(t *testing.T) {
	tests := []struct {
		name   string
		weight float64
		isUPS  bool
		want   float64
	}{
		{name: "zero", weight: 0, want: 0},
		{name: "below half kilo", weight: 0.1, want: 0.5},
		{name: "exact half kilo", weight: 0.5, want: 0.5},
		{name: "round up to next half kilo", weight: 0.6, want: 1},
		{name: "exact twenty kilos", weight: 20, want: 20},
		{name: "round up to twenty point five", weight: 20.1, want: 20.5},
		{name: "non-UPS exact twenty point five", weight: 20.5, want: 20.5},
		{name: "UPS exact twenty point five rounds to whole kilo", weight: 20.5, isUPS: true, want: 21},
		{name: "above twenty point five rounds to whole kilo", weight: 20.6, want: 21},
		{name: "large weight rounds to whole kilo", weight: 21.1, want: 22},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := roundBillableWeight(tt.weight, tt.isUPS)
			if got != tt.want {
				t.Fatalf("roundBillableWeight(%v, %v) = %v, want %v", tt.weight, tt.isUPS, got, tt.want)
			}
		})
	}
}

func TestCalculateInvoiceWeightUsesRatedAndReferenceWeight(t *testing.T) {
	tests := []struct {
		name     string
		shipment model.Shipment
		want     float64
	}{
		{
			name: "rated weight greater than reference weight",
			shipment: model.Shipment{
				ActualWeight:           10,
				BillableWeight:         5,
				CustomerReportedWeight: 3,
			},
			want: 5,
		},
		{
			name: "reference weight greater than rated weight",
			shipment: model.Shipment{
				ActualWeight:           10,
				BillableWeight:         3,
				CustomerReportedWeight: 5,
			},
			want: 5,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := calculateInvoiceWeight(tt.shipment)
			if got != tt.want {
				t.Fatalf("calculateInvoiceWeight() = %v, want %v", got, tt.want)
			}
		})
	}
}

func TestFormatAdditionalChargeLabelFormatsDHLTitleCaseWithColon(t *testing.T) {
	tests := []struct {
		name  string
		title string
		want  string
	}{
		{name: "delivery signature", title: "DELIVERY SIGNATURE", want: "Delivery Signature:"},
		{name: "remote area delivery", title: "REMOTE AREA DELIVERY", want: "Remote Area Delivery:"},
		{name: "already has colon", title: "Delivery Signature:", want: "Delivery Signature:"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := formatAdditionalChargeLabel(model.Shipment{Vendor: "dhl"}, tt.title)
			if got != tt.want {
				t.Fatalf("formatAdditionalChargeLabel() = %q, want %q", got, tt.want)
			}
		})
	}
}

func TestFormatAdditionalChargeLabelPreservesNonDHLLabels(t *testing.T) {
	got := formatAdditionalChargeLabel(model.Shipment{Vendor: "ups"}, "DELIVERY SIGNATURE")
	if got != "DELIVERY SIGNATURE" {
		t.Fatalf("formatAdditionalChargeLabel() = %q, want %q", got, "DELIVERY SIGNATURE")
	}
}

func TestFormatServiceLabelShortensFedExService(t *testing.T) {
	tests := []struct {
		name    string
		service string
		want    string
	}{
		{name: "international priority", service: "FedEx International Priority", want: "Export - Fedex IP"},
		{name: "international economy", service: "FedEx International Economy", want: "Export - Fedex IE"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := formatServiceLabel(
				model.Shipment{Vendor: "fedex"},
				"export",
				tt.service,
			)
			if got != tt.want {
				t.Fatalf("formatServiceLabel() = %q, want %q", got, tt.want)
			}
		})
	}
}
