package dao

import (
	"context"
	"time"
)

type RateCardGroupAssignmentDO struct {
	ID         int    `gorm:"column:id"`
	SourceType string `gorm:"column:source_type"`
	SourceID   string `gorm:"column:source_id"`
	GroupID    string `gorm:"column:group_id"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *int       `gorm:"column:created_by_id"`
	UpdatedByID *int       `gorm:"column:updated_by_id"`
}

func (do RateCardGroupAssignmentDO) TableName() string {
	return "rate_card_group_assignments"
}

type RateCardGroupAssignmentDAO interface {
	List(ctx context.Context, queryList []QueryForm, orderByList []OrderByForm, page *PageForm) (foundList []RateCardGroupAssignmentDO, total int64, err error)
}

type RateCardGroupAssignmentDAOImpl struct {
	conn Connection
}

func NewRateCardGroupAssignmentDAO(conn Connection) RateCardGroupAssignmentDAO {
	return &RateCardGroupAssignmentDAOImpl{conn: conn}
}

func (dao *RateCardGroupAssignmentDAOImpl) List(
	ctx context.Context,
	queryList []QueryForm,
	orderByList []OrderByForm,
	page *PageForm,
) ([]RateCardGroupAssignmentDO, int64, error) {
	return list[RateCardGroupAssignmentDO](dao.conn, &RateCardGroupAssignmentDO{}, ctx, queryList, orderByList, page)
}
