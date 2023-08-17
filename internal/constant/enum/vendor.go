package enum

type Vendor string

var (
	VendorUps Vendor = "ups"
)

var (
	_VendorMap = map[Vendor]bool{
		VendorUps: true,
	}
)

func (enum Vendor) IsValid() bool {
	return _VendorMap[enum]
}
