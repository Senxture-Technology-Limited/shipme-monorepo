package invoicesvc

type Invoice struct {
	ShipmeAcctNo string
	ShipmentMap  map[string]*Shipment // shipment number -> shipment
}

type Shipment struct {
	ShipperAcctNo string

	Currency                 string
	ShipmentNumber           string
	ShipDate                 string
	Zone                     string
	BillableWeight           string
	DestinationCountryAlpha2 string
	Remarks                  string // TODO : TBC

	ChargeList []Charge
}

type Charge struct {
	Title  string
	Type   string
	Amount string
}
