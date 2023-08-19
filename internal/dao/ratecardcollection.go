package dao

import (
	"context"
	"shipme-go/internal/constant/enum"
	"time"
)

/* Data Object Model */

type RateCardCollectionDO struct {
	ID            int    `gorm:"column:id"`
	CollectionID  string `gorm:"column:collection_id"`
	Name          string `gorm:"column:name"`
	Vendor        string `gorm:"column:vendor"`
	VendorService string `gorm:"column:vendor_service"`
	DeliveryType  string `gorm:"column:delivery_type"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *int       `gorm:"column:created_by_id"`
	UpdatedByID *int       `gorm:"column:updated_by_id"`
}

func (do RateCardCollectionDO) TableName() string {
	return "rate_card_collections"
}

/* DAO Form Model */

/* Table DAO */

type RateCardCollectionDAO interface {
	Get(ctx context.Context, queryList []QueryForm[enum.RateCardCollectionCol], orderByList []OrderByForm) (found *RateCardCollectionDO, err error)
	List(ctx context.Context, queryList []QueryForm[enum.RateCardCollectionCol], orderByList []OrderByForm, page *PageForm) (foundList []RateCardCollectionDO, total int64, err error)
}

type RateCardCollectionDAOImpl struct {
	conn Connection
}

func NewRateCardCollectionDAO(conn Connection) RateCardCollectionDAO {
	return &RateCardCollectionDAOImpl{conn: conn}
}

func (dao *RateCardCollectionDAOImpl) Get(
	ctx context.Context,
	queryList []QueryForm[enum.RateCardCollectionCol],
	orderByList []OrderByForm,
) (found *RateCardCollectionDO, err error) {
	return get[enum.RateCardCollectionCol, RateCardCollectionDO](dao.conn, &RateCardCollectionDO{}, ctx, queryList, orderByList)
}

func (dao *RateCardCollectionDAOImpl) List(
	ctx context.Context,
	queryList []QueryForm[enum.RateCardCollectionCol],
	orderByList []OrderByForm,
	page *PageForm,
) (foundList []RateCardCollectionDO, total int64, err error) {
	return list[enum.RateCardCollectionCol, RateCardCollectionDO](dao.conn, &RateCardCollectionDO{}, ctx, queryList, orderByList, page)
}
