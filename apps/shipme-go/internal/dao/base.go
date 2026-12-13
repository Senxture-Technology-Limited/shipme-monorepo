package dao

import (
	"context"
	"fmt"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func get[T any](
	conn Connection,
	model interface{},
	ctx context.Context,
	queryList []QueryForm,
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

func list[T any](
	conn Connection,
	model interface{},
	ctx context.Context,
	queryList []QueryForm,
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

func count(
	conn Connection,
	model interface{},
	ctx context.Context,
	queryList []QueryForm,
) (int64, error) {
	var total int64

	result := conn.getDb(ctx, model)
	if len(queryList) > 0 {
		stmt, args := ParseQueryFormList(queryList)
		result = result.Where(stmt, args...)
	}
	result = result.Count(&total)

	err := result.Error
	if err == gorm.ErrRecordNotFound {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("gorm: %w", err)
	}
	return total, nil
}

func update(conn Connection, model interface{}, ctx context.Context, queryList []QueryForm, updateList []UpdateForm) (rowsAffected int64, err error) {
	result := conn.getDb(ctx, model)
	if len(queryList) > 0 {
		stmt, args := ParseQueryFormList(queryList)
		result = result.Where(stmt, args...)
	}
	result = result.Updates(ParseUpdateFormList(updateList))
	err = result.Error
	if err == gorm.ErrRecordNotFound {
		return 0, nil
	} else if err != nil {
		return 0, fmt.Errorf("gorm: %w", err)
	}

	return result.RowsAffected, nil
}

func updateOne[T any](conn Connection, model interface{}, ctx context.Context, queryList []QueryForm, updateList []UpdateForm) (rowsAffected int64, err error) {
	total, err := count(conn, model, ctx, queryList)
	if err != nil {
		return 0, fmt.Errorf("count: %w", err)
	} else if total > 1 {
		return 0, ErrUpdateMultiple
	} else if total <= 0 {
		return 0, ErrUpdateNotFound
	}

	rowsAffected, err = update(conn, model, ctx, queryList, updateList)
	if err != nil {
		return 0, fmt.Errorf("update: %w", err)
	} else if rowsAffected != total {
		return 0, fmt.Errorf("rows affected (%d) != count (%d): %w", rowsAffected, total, ErrUnexpected)
	}

	return rowsAffected, nil
}
