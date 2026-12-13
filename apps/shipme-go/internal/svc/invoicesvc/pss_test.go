package invoicesvc

import (
	"testing"
	"time"

	"shipme-go/internal/dao"
)

func intPtr(v int) *int { return &v }

func TestPSSLookupUsesVersionInEffectOnShipDate(t *testing.T) {
	cancelledAt := time.Now()
	versionList := []dao.VendorCountryPSSVersionDO{
		{ID: 1, Vendor: "ups", Service: "65", DeliveryType: "export", Version: 1, EffectiveAt: "1970-01-01"},
		{ID: 2, Vendor: "ups", Service: "65", DeliveryType: "export", Version: 2, EffectiveAt: "2026-12-01"},
		{ID: 3, Vendor: "ups", Service: "65", DeliveryType: "export", Version: 3, EffectiveAt: "2026-12-10", CancelledAt: &cancelledAt},
		{ID: 4, Vendor: "ups", Service: "65", DeliveryType: "export", Version: 4, EffectiveAt: "2026-12-20"},
		{ID: 5, Vendor: "ups", Service: "65", DeliveryType: "export", Version: 5, EffectiveAt: "2026-12-20"},
	}
	pssList := []dao.VendorCountryPSSDO{
		{VersionID: intPtr(1), CountryAlpha2: "GB", PSS: 10},
		{VersionID: intPtr(1), CountryAlpha2: "US", PSS: 11},
		{VersionID: intPtr(2), CountryAlpha2: "GB", PSS: 20},
		{VersionID: intPtr(3), CountryAlpha2: "GB", PSS: 30},
		{VersionID: intPtr(4), CountryAlpha2: "GB", PSS: 40},
		{VersionID: intPtr(5), CountryAlpha2: "GB", PSS: 50},
		{VersionID: nil, CountryAlpha2: "GB", PSS: 99},
	}
	lookup := newPSSLookup(versionList, pssList)
	hkt, _ := time.LoadLocation("Asia/Hong_Kong")

	cases := []struct {
		name     string
		country  string
		shipDate time.Time
		want     float64
		wantOK   bool
	}{
		{"before the new version", "GB", time.Date(2026, 11, 30, 23, 59, 0, 0, hkt), 10, true},
		{"from 00:00 UTC+8 on its date", "GB", time.Date(2026, 11, 30, 16, 0, 0, 0, time.UTC), 20, true},
		{"cancelled version is skipped", "GB", time.Date(2026, 12, 15, 9, 0, 0, 0, hkt), 20, true},
		{"higher version wins on the same date", "GB", time.Date(2026, 12, 20, 9, 0, 0, 0, hkt), 50, true},
		{"country missing from the version in effect", "US", time.Date(2026, 12, 2, 9, 0, 0, 0, hkt), 0, false},
		{"country present in version 1", "US", time.Date(2026, 1, 2, 9, 0, 0, 0, hkt), 11, true},
	}
	for _, c := range cases {
		got, ok := lookup.get(" UPS ", "65", "Export", c.country, c.shipDate)
		if ok != c.wantOK || got != c.want {
			t.Errorf("%s: got (%v, %v), want (%v, %v)", c.name, got, ok, c.want, c.wantOK)
		}
	}

	if _, ok := lookup.get("ups", "07", "export", "GB", time.Now()); ok {
		t.Error("service without versions should have no PSS")
	}
}

func TestDateScan(t *testing.T) {
	cases := []any{
		time.Date(2026, 12, 1, 0, 0, 0, 0, time.UTC),
		time.Date(2026, 12, 1, 0, 0, 0, 0, time.FixedZone("UTC+8", 8*60*60)),
		[]byte("2026-12-01"),
		"2026-12-01T00:00:00Z",
	}
	for _, value := range cases {
		var d dao.Date
		if err := d.Scan(value); err != nil || d != "2026-12-01" {
			t.Errorf("Scan(%v) = %q, %v", value, d, err)
		}
	}
}
