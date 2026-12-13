package invoicesvc

import (
	"sort"
	"strings"
	"time"

	"shipme-go/internal/dao"
)

// PSS versions take effect at 00:00 in this zone, matching shipme-strapi's PSS_TIMEZONE.
var pssLocation = time.FixedZone("UTC+8", 8*60*60)

// pssLookup resolves the PSS rate of a shipment from the version in effect on its ship date.
type pssLookup struct {
	versionMap map[string][]pssVersion // key: vendor;service;deliveryType, newest first
}

type pssVersion struct {
	effectiveAt string // YYYY-MM-DD
	version     int
	rateMap     map[string]float64 // country alpha-2 -> pss per kg
}

func newPSSLookup(versionList []dao.VendorCountryPSSVersionDO, pssList []dao.VendorCountryPSSDO) pssLookup {
	rateMapByVersion := map[int]map[string]float64{}
	for _, pss := range pssList {
		if pss.VersionID == nil {
			continue
		}
		country := strings.ToUpper(strings.TrimSpace(pss.CountryAlpha2))
		if country == "" {
			continue
		}
		if _, ok := rateMapByVersion[*pss.VersionID]; !ok {
			rateMapByVersion[*pss.VersionID] = map[string]float64{}
		}
		rateMapByVersion[*pss.VersionID][country] = pss.PSS
	}

	lookup := pssLookup{versionMap: map[string][]pssVersion{}}
	for _, version := range versionList {
		if version.CancelledAt != nil || version.EffectiveAt == "" {
			continue
		}
		key := pssKey(version.Vendor, version.Service, version.DeliveryType)
		lookup.versionMap[key] = append(lookup.versionMap[key], pssVersion{
			effectiveAt: string(version.EffectiveAt),
			version:     version.Version,
			rateMap:     rateMapByVersion[version.ID],
		})
	}
	for _, list := range lookup.versionMap {
		sort.Slice(list, func(i, j int) bool {
			if list[i].effectiveAt == list[j].effectiveAt {
				return list[i].version > list[j].version
			}
			return list[i].effectiveAt > list[j].effectiveAt
		})
	}
	return lookup
}

// get returns false when no version is in effect on shipDate or that version has no rate for the country.
func (lookup pssLookup) get(vendor, service, deliveryType, countryAlpha2 string, shipDate time.Time) (float64, bool) {
	date := shipDate.In(pssLocation).Format("2006-01-02")
	for _, version := range lookup.versionMap[pssKey(vendor, service, deliveryType)] {
		if version.effectiveAt > date {
			continue
		}
		rate, ok := version.rateMap[strings.ToUpper(strings.TrimSpace(countryAlpha2))]
		return rate, ok
	}
	return 0, false
}

func pssKey(vendor, service, deliveryType string) string {
	return strings.Join([]string{
		strings.ToLower(strings.TrimSpace(vendor)),
		strings.TrimSpace(service),
		strings.ToLower(strings.TrimSpace(deliveryType)),
	}, ";")
}
