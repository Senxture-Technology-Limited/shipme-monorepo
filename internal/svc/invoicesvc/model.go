package invoicesvc

import "time"

type Invoice struct {
	ShipmeAcctNo string
	ShipmentMap  map[string]*Shipment // shipment number -> shipment
}

type Shipment struct {
	ShipperAcctNo string

	Currency                 string
	ShipmentNumber           string
	ShipDate                 *time.Time
	Zone                     string
	BillableWeight           string
	DestinationCountryAlpha2 string
	Remarks                  string // TODO : TBC

	ChargeList []Charge
}

type Charge struct {
	Title  string
	Type   string
	Amount float64
}
