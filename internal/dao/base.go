package dao

import (
	"context"
	"fmt"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func get[E any, T any](
	conn Connection,
	model interface{},
	ctx context.Context,
	queryList []QueryForm[E],
	orderByList []OrderByForm,
) (*T, error) {
	var (
		found T
		err   error
	)

	result := conn.getDb(ctx, model)
	if len(queryList) > 0 {
		stmt, args := ParseQueryFormList(queryList)
		result = result.Where(stmt, args...)
	}
	for _, orderBy := range orderByList {
		result = result.Order(clause.OrderByColumn{Column: clause.Column{Name: orderBy.Column}, Desc: orderBy.IsDesc})
	}

	err = result.First(&found).Error
	if err == gorm.ErrRecordNotFound {
		return nil, nil
	} else if err != nil {
		return nil, fmt.Errorf("gorm: %w", err)
	}

	return &found, nil
}

func list[E any, T any](
	conn Connection,
	model interface{},
	ctx context.Context,
	queryList []QueryForm[E],
	orderByList []OrderByForm,
	page *PageForm,
) ([]T, int64, error) {
	foundList := []T{}
	result := conn.getDb(ctx, model)
	// TODO: apply query form

	total, err := count(conn, model, ctx, queryList)
	if err != nil {
		return nil, 0, fmt.Errorf("count: %w", err)
	}

	if len(queryList) > 0 {
		stmt, args := ParseQueryFormList(queryList)
		result = result.Where(stmt, args...)
	}
	for _, orderBy := range orderByList {
		result = result.Order(clause.OrderByColumn{Column: clause.Column{Name: orderBy.Column}, Desc: orderBy.IsDesc})
	}

	if page != nil {
		result = result.Limit(page.Size).Offset(page.GetOffset())
	}

	result = result.Find(&foundList)
	err = result.Error
	if err == gorm.ErrRecordNotFound {
		return nil, total, nil
	}
	if err != nil {
		return nil, total, fmt.Errorf("gorm: %w", err)
	}

	return foundList, total, nil
}

func count[E any](
	conn Connection,
	model interface{},
	ctx context.Context,
	queryList []QueryForm[E],
) (int64, error) {
	var total int64
	result := conn.getDb(ctx, model).Count(&total)
	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("gorm: %w", err)
	}
	return total, nil
}
