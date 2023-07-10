package dao

type UPSFuelSurcharge struct {
	ID            string  `db:"id"`
	Date          int     `db:"date"`
	Percentage    float64 `db:"percentage"`
	CountryAlpha2 string  `db:"country_alpha_2"`
}

func (surcharge *UPSFuelSurcharge) TableName() string {
	return "ups_fuel_surcharges"
}

func (surcharge *UPSFuelSurcharge) FullFieldList() []string {
	return []string{"id", "date", "percentage", "country_alpha_2"}
}
