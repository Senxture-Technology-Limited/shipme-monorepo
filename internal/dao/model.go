package dao

import "time"

type UPSFuelSurcharge struct {
	ID            string     `db:"id"`
	Date          int        `db:"date"`
	Percentage    float64    `db:"percentage"`
	CountryAlpha2 string     `db:"country_alpha_2"`
	CreatedAt     *time.Time `db:"created_at"`
	UpdatedAt     *time.Time `db:"updated_at"`
}

func (surcharge *UPSFuelSurcharge) TableName() string {
	return "ups_fuel_surcharges"
}

func (surcharge *UPSFuelSurcharge) FullFieldList() []string {
	return []string{"id", "date", "percentage", "country_alpha_2", "created_at", "updated_at"}
}
