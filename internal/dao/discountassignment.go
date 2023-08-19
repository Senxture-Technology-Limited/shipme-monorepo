package dao

import (
	"context"
	"shipme-go/internal/constant/enum"
	"time"
)

/* Data Object Model */

type DiscountAssignmentDO struct {
	ID           int               `gorm:"column:id"`
	Vendor       string            `gorm:"column:vendor"`
	SourceID     string            `gorm:"column:source_id"`
	SourceType   string            `gorm:"column:source_type"`
	TargetType   string            `gorm:"column:target_type"`
	TargetID     string            `gorm:"column:target_id"`
	DiscountType enum.DiscountType `gorm:"column:discount_type"`
	Discount     float64           `gorm:"column:discount"`

	CreatedAt    *time.Time `gorm:"column:created_at"`
	UpdatedAt    *time.Time `gorm:"column:updated_at"`
	PublishedAt  *time.Time `gorm:"column:published_at"`
	CreatedByID  *int       `gorm:"column:created_by_id"`
	UpdatedByID  *int       `gorm:"column:updated_by_id"`
	CollectionID *string    `gorm:"column:collection_id"`
}

func (do DiscountAssignmentDO) TableName() string {
	return "discount_assignments"
}

/* DAO Form Model */

/* Table DAO */

type DiscountAssignmentDAO interface {
	Get(ctx context.Context, queryList []QueryForm[enum.DiscountAssignmentCol], orderByList []OrderByForm) (found *DiscountAssignmentDO, err error)

	List(ctx context.Context, queryList []QueryForm[enum.DiscountAssignmentCol], orderByList []OrderByForm, page *PageForm) (foundList []DiscountAssignmentDO, total int64, err error)
}

type DiscountAssignmentDAOImpl struct {
	conn Connection
}

func NewDiscountAssignmentDAO(conn Connection) DiscountAssignmentDAO {
	return &DiscountAssignmentDAOImpl{conn: conn}
}

func (dao *DiscountAssignmentDAOImpl) Get(
	ctx context.Context,
	queryList []QueryForm[enum.DiscountAssignmentCol],
	orderByList []OrderByForm,
) (*DiscountAssignmentDO, error) {
	return get[enum.DiscountAssignmentCol, DiscountAssignmentDO](dao.conn, &DiscountAssignmentDO{}, ctx, queryList, orderByList)
}

func (dao *DiscountAssignmentDAOImpl) List(
	ctx context.Context,
	queryList []QueryForm[enum.DiscountAssignmentCol],
	orderByList []OrderByForm,
	page *PageForm,
) ([]DiscountAssignmentDO, int64, error) {
	return list[enum.DiscountAssignmentCol, DiscountAssignmentDO](dao.conn, &DiscountAssignmentDO{}, ctx, queryList, orderByList, page)
}
