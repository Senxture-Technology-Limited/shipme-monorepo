package model

import "time"

type Result struct {
	RespCode  RespCode
	Data      interface{}
	ErrorList []string
}

type Customer struct {
	ShipmeAcctNo    string `json:"shipmeAcctNo"`
	CompanyName     string `json:"companyName"`
	Manager         string `json:"manager"`
	PaymentTerm     int    `json:"paymentTerm"`
	PaymentSchedule string `json:"paymentSchedule"`
	Status          string `json:"status"`
	ByAcc           string `json:"byAcc"`
	CreditLimit     string `json:"creditLimit"`
	SpecialRate     string `json:"specialRate"`
	Discount        string `json:"discount"`
	Email           string `json:"email"`
	Email2          string `json:"email2"`
	Email3          string `json:"email3"`
	ContactNo       string `json:"contactNo"`
	ContactName     string `json:"contactName"`
	Address         string `json:"address"`
	Address1        string `json:"address1"`
	Address2        string `json:"address2"`
	Address3        string `json:"address3"`
	Remark          string `json:"remark"`
	RemarkFullName  string `json:"remarkFullName"`
}

type FuelSurcharge struct {
	EffectiveStartDateUnixDay int64   `json:"effectiveStartDateUnixDay"`
	Surcharge                 float64 `json:"surcharge"`
}

type Invoice struct {
	ShipmeAcctNo string              `json:"shipmeAcctNo"`
	ShipmentMap  map[string]Shipment `json:"shipmentMap"`
}

type Shipment struct {
	ShipperAcctNo string `json:"shipper_acct_no"`
	Vendor        string `json:"vendor"`

	Currency                 string  `json:"currency"`
	ShipmentNumber           string  `json:"shipmentNumber"`
	ShipDateUnixDay          int64   `json:"shipDateUnixDay"`
	Zone                     string  `json:"zone"`
	ServiceCode              string  `json:"serviceCode"`
	PackageType              string  `json:"packageType"`
	ActualWeight             float64 `json:"actualWeight"`
	BillableWeight           float64 `json:"billableWeight"`
	CustomerReportedWeight   float64 `json:"customerReportedWeight"`
	FromCountryAlpha2        string  `json:"fromCountryAlpha2"`
	DestinationCountryAlpha2 string  `json:"destinationCountryAlpha2"`
	Remarks                  string  `json:"remarks"`

	ChargeList []ShipmentCharge `json:"chargeList"`
}

func (shipment Shipment) GetShipDate() (date time.Time) {
	hkt, _ := time.LoadLocation("Asia/Hong_Kong")
	return time.Unix(shipment.ShipDateUnixDay, 0).In(hkt)
}

type ShipmentCharge struct {
	Title  string  `json:"title"`
	Type   string  `json:"type"`
	Amount float64 `json:"amount"`
}

type Contact struct {
	Name        string   `json:"name"`
	PhoneNoList []string `json:"phone_no_list"`
	EmailList   []string `json:"email_list"`
}

type Address struct {
}
