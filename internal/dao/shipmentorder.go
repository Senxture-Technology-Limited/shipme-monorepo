package dao

import (
	"context"
)

/* Data Object Model */

type ShipmentOrderDO struct {
	ID                  int      `gorm:"column:id"`
	OrderID             string   `gorm:"column:order_id"`
	TrackNo             string   `gorm:"column:track_no"`
	ShipmeAcctNo        string   `gorm:"column:shipme_acct_no"`
	QuotationAmt        *float64 `gorm:"column:quotation_amt"`
	QuotationCcy        *string  `gorm:"column:quotation_ccy"`
	QuotationPercentage *float64 `gorm:"column:quotation_percentage"`
}

func (do ShipmentOrderDO) TableName() string {
	return "shipment_orders"
}

/* Table DAO */

type ShipmentOrderDAO interface {
	Get(ctx context.Context, queryList []QueryForm, orderByList []OrderByForm) (*ShipmentOrderDO, error)
}

type ShipmentOrderDAOImpl struct {
	conn Connection
}

func NewShipmentOrderDAO(conn Connection) ShipmentOrderDAO {
	return &ShipmentOrderDAOImpl{conn: conn}
}

func (dao *ShipmentOrderDAOImpl) Get(
	ctx context.Context,
	queryList []QueryForm,
	orderByList []OrderByForm,
) (*ShipmentOrderDO, error) {
	return get[ShipmentOrderDO](dao.conn, &ShipmentOrderDO{}, ctx, queryList, orderByList)
}
