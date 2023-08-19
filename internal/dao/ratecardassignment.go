package dao

import (
	"context"
	"shipme-go/internal/constant/enum"
	"time"
)

/* Data Object Model */

type RateCardAssignmentDO struct {
	ID                   int    `gorm:"column:id"`
	SourceType           string `gorm:"column:source_type"`
	SourceID             string `gorm:"column:source_id"`
	RateCardCollectionID string `gorm:"column:rate_card_collection_id"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *int       `gorm:"column:created_by_id"`
	UpdatedByID *int       `gorm:"column:updated_by_id"`
}

func (do RateCardAssignmentDO) TableName() string {
	return "rate_card_assignments"
}

/* DAO Form Model */

/* Table DAO */

type RateCardAssignmentDAO interface {
	Get(ctx context.Context, queryList []QueryForm[enum.RateCardAssignmentCol], orderByList []OrderByForm) (found *RateCardAssignmentDO, total error)

	List(ctx context.Context, queryList []QueryForm[enum.RateCardAssignmentCol], orderByList []OrderByForm, page *PageForm) (foundList []RateCardAssignmentDO, total int64, err error)
}

type RateCardAssignmentDAOImpl struct {
	conn Connection
}

func NewRateCardAssignmentDAO(conn Connection) RateCardAssignmentDAO {
	return &RateCardAssignmentDAOImpl{conn: conn}
}

func (dao *RateCardAssignmentDAOImpl) Get(
	ctx context.Context,
	queryList []QueryForm[enum.RateCardAssignmentCol],
	orderByList []OrderByForm,
) (*RateCardAssignmentDO, error) {
	return get[enum.RateCardAssignmentCol, RateCardAssignmentDO](dao.conn, &RateCardAssignmentDO{}, ctx, queryList, orderByList)
}

func (dao *RateCardAssignmentDAOImpl) List(
	ctx context.Context,
	queryList []QueryForm[enum.RateCardAssignmentCol],
	orderByList []OrderByForm,
	page *PageForm,
) ([]RateCardAssignmentDO, int64, error) {
	return list[enum.RateCardAssignmentCol, RateCardAssignmentDO](dao.conn, &RateCardAssignmentDO{}, ctx, queryList, orderByList, page)
}
