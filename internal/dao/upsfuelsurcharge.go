package dao

import (
	"context"
	"fmt"
	"shipme-go/internal/constant/enum"
)

type UPSFuelSurchargeDAO interface {
	GetLatestOne(ctx context.Context, vendor string) (*UPSFuelSurchargeDO, error)
	GetList(ctx context.Context, vendor string) ([]UPSFuelSurchargeDO, error)
}

type UPSFuelSurchargeDAOImpl struct {
	conn Connection
}

func NewUPSFuelSurchargeDAO(conn Connection) UPSFuelSurchargeDAO {
	return &UPSFuelSurchargeDAOImpl{conn: conn}
}

func (dao *UPSFuelSurchargeDAOImpl) GetLatestOne(ctx context.Context, vendor string) (*UPSFuelSurchargeDO, error) {
	surcharge := UPSFuelSurchargeDO{}
	stmt, args := ParseQueryFormList([]QueryForm{{Column: "vendor", Operator: enum.QueryOperatorTypeEqual, Value: vendor}})
	result := dao.conn.getDb(ctx, &surcharge).Where(stmt, args).Order("date DESC").First(&surcharge)
	if result.Error != nil {
		return nil, fmt.Errorf("gorm: %w", result.Error)
	}
	return &surcharge, nil
}

func (dao *UPSFuelSurchargeDAOImpl) GetList(ctx context.Context, vendor string) ([]UPSFuelSurchargeDO, error) {
	surchargeList := []UPSFuelSurchargeDO{}
	stmt, args := ParseQueryFormList([]QueryForm{{Column: "vendor", Operator: enum.QueryOperatorTypeEqual, Value: vendor}})
	result := dao.conn.getDb(ctx, &UPSFuelSurchargeDO{}).Where(stmt, args).Order("date DESC").Find(&surchargeList)
	if result.Error != nil {
		return nil, fmt.Errorf("gorm: %w", result.Error)
	}
	return surchargeList, nil
}
