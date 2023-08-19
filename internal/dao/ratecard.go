package dao

import (
	"context"
	"shipme-go/internal/constant/enum"
	"time"
)

/* Data Object Model */

type RateCardDO struct {
	ID            int      `gorm:"column:id"`
	UserTier      string   `gorm:"column:user_tier"`
	VendorService string   `gorm:"column:vendor_service"`
	WeightFrom    float64  `gorm:"column:weight_from"`
	PriceAmt      float64  `gorm:"column:price_amt"`
	WeightUnit    string   `gorm:"column:weight_unit"`
	PriceCcy      string   `gorm:"column:price_ccy"`
	ToCode        string   `gorm:"column:to_code"`
	ToCodeType    string   `gorm:"column:to_code_type"`
	Vendor        string   `gorm:"column:vendor"`
	DeliveryType  string   `gorm:"column:delivery_type"`
	WeightTill    *float64 `gorm:"column:weight_till"`
	CollectionID  string   `gorm:"column:collection_id"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *int       `gorm:"column:created_by_id"`
	UpdatedByID *int       `gorm:"column:updated_by_id"`
}

func (do RateCardDO) TableName() string {
	return "rate_cards"
}

/* DAO Form Model */

/* Table DAO */

type RateCardDAO interface {
	Get(ctx context.Context, queryList []QueryForm[enum.RateCardCol], orderByList []OrderByForm) (*RateCardDO, error)
	List(ctx context.Context, queryList []QueryForm[enum.RateCardCol], orderByList []OrderByForm, page *PageForm) ([]RateCardDO, int64, error)
}

type RateCardDAOImpl struct {
	conn Connection
}

func NewRateCardDAO(conn Connection) RateCardDAO {
	return &RateCardDAOImpl{conn: conn}
}

func (dao *RateCardDAOImpl) Get(
	ctx context.Context,
	queryList []QueryForm[enum.RateCardCol],
	orderByList []OrderByForm,
) (*RateCardDO, error) {
	return get[enum.RateCardCol, RateCardDO](dao.conn, &RateCardDO{}, ctx, queryList, orderByList)
}

func (dao *RateCardDAOImpl) List(
	ctx context.Context,
	queryList []QueryForm[enum.RateCardCol],
	orderByList []OrderByForm,
	page *PageForm,
) ([]RateCardDO, int64, error) {
	return list[enum.RateCardCol, RateCardDO](dao.conn, &RateCardDO{}, ctx, queryList, orderByList, page)
}
