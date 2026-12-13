package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/constant/enum"
	"strings"

	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

type Connection interface {
	BeginTx(ctx context.Context) (conn Connection, err error)
	CommitTx() error
	RollbackTx() error

	getDb(ctx context.Context, model interface{}) *gorm.DB
}

type Config struct {
	DbType   enum.DbType
	DbSource string
}

type ConnectionImpl struct {
	db   *gorm.DB
	isTx bool
}

func New(config Config) (conn Connection, err error) {
	switch config.DbType {
	case enum.DbTypeMysql:
		conn, err = SetupMySQL(config)
		if err != nil {
			return nil, fmt.Errorf("setup mysql: %w", err)
		}
	case enum.DbTypePostgres:
		conn, err = SetupPostgres(config)
		if err != nil {
			return nil, fmt.Errorf("setup postgres: %w", err)
		}
	default:
		return nil, ErrInvalidDbType
	}

	return conn, nil
}

func SetupMySQL(config Config) (conn Connection, err error) {
	dataSource := fmt.Sprintf(config.DbSource)
	db, err := gorm.Open(mysql.Open(dataSource), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("sqlx.Open: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("db.DB: %w", err)
	}
	err = sqlDB.Ping()
	if err != nil {
		return nil, fmt.Errorf("db.DB.Ping: %w", err)
	}

	return &ConnectionImpl{db: db}, nil
}

func SetupPostgres(config Config) (conn Connection, err error) {
	db, err := gorm.Open(postgres.Open(config.DbSource), &gorm.Config{})
	if err != nil {
		return nil, fmt.Errorf("gorm.Open: %w", err)
	}

	sqlDB, err := db.DB()
	if err != nil {
		return nil, fmt.Errorf("db.DB: %w", err)
	}
	if err := sqlDB.Ping(); err != nil {
		return nil, fmt.Errorf("db.DB.Ping: %w", err)
	}

	return &ConnectionImpl{db: db}, nil
}

func (dao *ConnectionImpl) BeginTx(ctx context.Context) (Connection, error) {
	tx := dao.db.WithContext(ctx).Begin()
	if err := tx.Error; err != nil {
		return nil, fmt.Errorf("gorm begin: %w", err)
	}
	return &ConnectionImpl{db: tx, isTx: true}, nil
}

func (dao *ConnectionImpl) CommitTx() error {
	if !dao.isTx {
		return ErrInvalidDbTx
	}

	result := dao.db.Commit()
	if err := result.Error; err != nil {
		return fmt.Errorf("gorm: %w", err)
	}

	return nil
}

func (dao *ConnectionImpl) RollbackTx() error {
	if !dao.isTx {
		return ErrInvalidDbTx
	}

	result := dao.db.Rollback()
	if err := result.Error; err != nil {
		return fmt.Errorf("gorm: %w", err)
	}

	return nil
}

func (dao *ConnectionImpl) getDb(ctx context.Context, model interface{}) *gorm.DB {
	return dao.db.WithContext(ctx).Model(model)
}

type PageForm struct {
	Page int
	Size int
}

func (form *PageForm) GetOffset() int {
	return (form.Page - 1) * form.Size
}

type OrderByForm struct {
	Column string
	IsDesc bool
}

type QueryForm struct {
	Column   enum.Col
	Operator enum.QueryOperatorType
	Value    interface{}
}

func ParseQueryFormList(queryList []QueryForm) (stmt string, args []interface{}) {
	queryParts := make([]string, 0, len(queryList))
	args = make([]interface{}, 0, len(queryList))

	for _, query := range queryList {
		switch query.Operator {
		case enum.QueryOperatorTypeEqual:
			queryParts = append(queryParts, fmt.Sprintf("%v = ?", query.Column))
		case enum.QueryOperatorTypeIn:
			queryParts = append(queryParts, fmt.Sprintf("%v IN (?)", query.Column))
		case enum.QueryOperatorTypeLt:
			queryParts = append(queryParts, fmt.Sprintf("%v < ?", query.Column))
		case enum.QueryOperatorTypeLte:
			queryParts = append(queryParts, fmt.Sprintf("%v <= ?", query.Column))
		case enum.QueryOperatorTypeGt:
			queryParts = append(queryParts, fmt.Sprintf("%v > ?", query.Column))
		case enum.QueryOperatorTypeGte:
			queryParts = append(queryParts, fmt.Sprintf("%v >= ?", query.Column))
		default:
			panic("unknown query operator type: " + string(query.Operator))
		}

		args = append(args, query.Value)
	}

	return strings.Join(queryParts, " AND "), args
}

type UpdateForm struct {
	Column enum.Col
	Value  interface{}
}

func ParseUpdateFormList(updateList []UpdateForm) (argsMap map[string]interface{}) {
	argsMap = make(map[string]interface{}, len(updateList))
	for _, update := range updateList {
		argsMap[string(update.Column)] = update.Value
	}

	return argsMap
}
