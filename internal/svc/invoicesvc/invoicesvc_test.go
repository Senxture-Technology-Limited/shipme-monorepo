package invoicesvc

import (
	"math"
	"shipme-go/internal/dao"
	"shipme-go/internal/model"
	"strconv"
	"testing"

	"github.com/xuri/excelize/v2"
)

func TestTotalRateCardFormulasSplitIncludedAndServiceFuel(t *testing.T) {
	freightFormula := totalRateCardFreightFormula(400, 20)
	wantFreightFormula := "=ROUNDUP(400.000000 / (1 + O22), 2)"
	if freightFormula != wantFreightFormula {
		t.Fatalf("totalRateCardFreightFormula() = %q, want %q", freightFormula, wantFreightFormula)
	}

	fuelFormula := totalRateCardFuelFormula(400, 20)
	wantFuelFormula := "=ROUNDUP((400.000000 - K21) + SUM(INDIRECT(\"K24:K\"&(Y22 - 1))) * O22, 2)"
	if fuelFormula != wantFuelFormula {
		t.Fatalf("totalRateCardFuelFormula() = %q, want %q", fuelFormula, wantFuelFormula)
	}
}

func TestTotalRateCardFormulasCalculateExpectedBreakdown(t *testing.T) {
	excel := excelize.NewFile()
	defer excel.Close()
	sheet := excel.GetSheetName(0)

	excel.SetCellFloat(sheet, "O22", 0.3, 4, 64)
	excel.SetCellFloat(sheet, "K24", 20, 2, 64)
	excel.SetCellInt(sheet, "Y22", 25)
	excel.SetCellFormula(sheet, "K21", totalRateCardFreightFormula(400, 20))
	excel.SetCellFormula(sheet, "K22", totalRateCardFuelFormula(400, 20))
	excel.SetCellFormula(sheet, "K25", "=SUM(K21:K24)")

	assertCalculatedAmount(t, excel, sheet, "K21", 307.7)
	assertCalculatedAmount(t, excel, sheet, "K22", 98.3)
	assertCalculatedAmount(t, excel, sheet, "K25", 426)
}

func assertCalculatedAmount(t *testing.T, excel *excelize.File, sheet, cell string, want float64) {
	t.Helper()
	value, err := excel.CalcCellValue(sheet, cell)
	if err != nil {
		t.Fatalf("calculate %s: %v", cell, err)
	}
	got, err := strconv.ParseFloat(value, 64)
	if err != nil {
		t.Fatalf("parse %s value %q: %v", cell, value, err)
	}
	if math.Abs(got-want) > 0.000001 {
		t.Fatalf("%s = %v, want %v", cell, got, want)
	}
}

func TestInvoiceRateCandidatesPreferAssignedFreightOverPublicTotal(t *testing.T) {
	lookup := invoiceRateLookup{
		assignedFreight: map[string]dao.RateCardCollectionDO{
			rateCollectionKey("ups", "65", "import", ""): {CollectionID: "assigned-freight"},
		},
		publicTotal: map[string]dao.RateCardCollectionDO{
			rateCollectionKey("ups", "65", "import", ""): {CollectionID: "public-total", CollectionType: "total"},
		},
	}

	candidates := invoiceRateCandidates(lookup, "ups", "65", "import", "")
	if len(candidates) != 2 {
		t.Fatalf("candidate count = %d, want 2", len(candidates))
	}
	if candidates[0].collection.CollectionID != "assigned-freight" || candidates[0].isTotal {
		t.Fatalf("first candidate = %+v, want assigned freight", candidates[0])
	}
	if candidates[1].collection.CollectionID != "public-total" || !candidates[1].isTotal {
		t.Fatalf("second candidate = %+v, want public total", candidates[1])
	}
}

func TestInvoiceRateCandidatesTryAssignedTotalBeforeAssignedFreight(t *testing.T) {
	lookup := invoiceRateLookup{
		assignedTotal: map[string]dao.RateCardCollectionDO{
			rateCollectionKey("ups", "65", "import", ""): {CollectionID: "assigned-total", CollectionType: "total"},
		},
		assignedFreight: map[string]dao.RateCardCollectionDO{
			rateCollectionKey("ups", "65", "import", ""): {CollectionID: "assigned-freight"},
		},
	}

	candidates := invoiceRateCandidates(lookup, "ups", "65", "import", "")
	if len(candidates) != 2 {
		t.Fatalf("candidate count = %d, want 2", len(candidates))
	}
	if candidates[0].collection.CollectionID != "assigned-total" || !candidates[0].isTotal {
		t.Fatalf("first candidate = %+v, want assigned total", candidates[0])
	}
	if candidates[1].collection.CollectionID != "assigned-freight" || candidates[1].isTotal {
		t.Fatalf("second candidate = %+v, want assigned freight", candidates[1])
	}
}

func TestFindRateCollectionPrefersPackageSpecificThenGeneral(t *testing.T) {
	general := dao.RateCardCollectionDO{CollectionID: "general"}
	envelope := dao.RateCardCollectionDO{CollectionID: "envelope", PackageType: "FEDEX_ENVELOPE"}
	collectionMap := map[string]dao.RateCardCollectionDO{
		rateCollectionKey("fedex", "INTERNATIONAL_PRIORITY", "export", ""):               general,
		rateCollectionKey("fedex", "INTERNATIONAL_PRIORITY", "export", "FEDEX_ENVELOPE"): envelope,
	}

	if got := findRateCollection(collectionMap, "fedex", "INTERNATIONAL_PRIORITY", "export", "FEDEX_ENVELOPE"); got.CollectionID != envelope.CollectionID {
		t.Fatalf("specific package matched collection %q, want %q", got.CollectionID, envelope.CollectionID)
	}
	if got := findRateCollection(collectionMap, "fedex", "INTERNATIONAL_PRIORITY", "export", "FEDEX_PAK"); got.CollectionID != general.CollectionID {
		t.Fatalf("missing package-specific rate matched collection %q, want general collection %q", got.CollectionID, general.CollectionID)
	}
	if got := findRateCollection(collectionMap, "fedex", "INTERNATIONAL_PRIORITY", "export", "YOUR_PACKAGING"); got.CollectionID != general.CollectionID {
		t.Fatalf("YOUR_PACKAGING matched collection %q, want general collection %q", got.CollectionID, general.CollectionID)
	}
}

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

func TestShouldIgnoreCalculatedDemandChargeKeepsAdditionalHandlingSurcharge(t *testing.T) {
	tests := []struct {
		title string
		want  bool
	}{
		{title: "Demand Surcharge", want: true},
		{title: "Peak/Demand Season", want: true},
		{title: "Demand - Additional Handling Surcharge", want: false},
	}

	for _, tt := range tests {
		t.Run(tt.title, func(t *testing.T) {
			if got := shouldIgnoreCalculatedDemandCharge(tt.title); got != tt.want {
				t.Fatalf("shouldIgnoreCalculatedDemandCharge(%q) = %v, want %v", tt.title, got, tt.want)
			}
		})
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
