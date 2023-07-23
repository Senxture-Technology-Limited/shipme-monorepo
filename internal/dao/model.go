package dao

import "time"

type UPSFuelSurcharge struct {
	ID            string  `db:"id"`
	Date          int     `db:"date"`
	Percentage    float64 `db:"percentage"`
	CountryAlpha2 string  `db:"country_alpha_2"`

	CreatedAt   *time.Time `db:"created_at"`
	UpdatedAt   *time.Time `db:"updated_at"`
	PublishedAt *time.Time `db:"published_at"`
	CreatedByID *string    `db:"created_by_id"`
	UpdatedByID *string    `db:"updated_by_id"`
}

func (surcharge *UPSFuelSurcharge) TableName() string {
	return "ups_fuel_surcharges"
}
