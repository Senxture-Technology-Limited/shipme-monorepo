package dao

import (
	"context"
	"time"
)

type RateCardGroupMemberDO struct {
	ID           int    `gorm:"column:id"`
	GroupID      string `gorm:"column:group_id"`
	CollectionID string `gorm:"column:collection_id"`
	Membership   string `gorm:"column:membership"`

	CreatedAt   *time.Time `gorm:"column:created_at"`
	UpdatedAt   *time.Time `gorm:"column:updated_at"`
	PublishedAt *time.Time `gorm:"column:published_at"`
	CreatedByID *int       `gorm:"column:created_by_id"`
	UpdatedByID *int       `gorm:"column:updated_by_id"`
}

func (do RateCardGroupMemberDO) TableName() string {
	return "rate_card_group_members"
}

type RateCardGroupMemberDAO interface {
	List(ctx context.Context, queryList []QueryForm, orderByList []OrderByForm, page *PageForm) (foundList []RateCardGroupMemberDO, total int64, err error)
}

type RateCardGroupMemberDAOImpl struct {
	conn Connection
}

func NewRateCardGroupMemberDAO(conn Connection) RateCardGroupMemberDAO {
	return &RateCardGroupMemberDAOImpl{conn: conn}
}

func (dao *RateCardGroupMemberDAOImpl) List(
	ctx context.Context,
	queryList []QueryForm,
	orderByList []OrderByForm,
	page *PageForm,
) ([]RateCardGroupMemberDO, int64, error) {
	return list[RateCardGroupMemberDO](dao.conn, &RateCardGroupMemberDO{}, ctx, queryList, orderByList, page)
}
