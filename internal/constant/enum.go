package constant

type CustomerStatus string

var (
	CustomerStatusWin CustomerStatus = "win" // mean that customer placed his/her first order
)

type DbType string

var (
	DbTypeMySQL DbType = "mysql"
)

type Vendor string

var (
	VendorUPS Vendor = "ups"
)
