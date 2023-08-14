package dao

import (
	"context"
	"fmt"
)

type UPSFuelSurchargeDAO interface {
	GetLatestOne(ctx context.Context) (*UPSFuelSurchargeDO, error)
	GetList(ctx context.Context) ([]UPSFuelSurchargeDO, error)
}

type UPSFuelSurchargeDAOImpl struct {
	conn Connection
}

func NewUPSFuelSurchargeDAO(conn Connection) UPSFuelSurchargeDAO {
	return &UPSFuelSurchargeDAOImpl{conn: conn}
}

func (dao *UPSFuelSurchargeDAOImpl) GetLatestOne(ctx context.Context) (*UPSFuelSurchargeDO, error) {
	surcharge := UPSFuelSurchargeDO{}
	result := dao.conn.getDb(ctx, &surcharge).Order("date DESC").First(&surcharge)
	if result != nil {
		return nil, fmt.Errorf("gorm: %w", result.Error)
	}
	return &surcharge, nil
}

func (dao *UPSFuelSurchargeDAOImpl) GetList(ctx context.Context) ([]UPSFuelSurchargeDO, error) {
	surchargeList := []UPSFuelSurchargeDO{}
	result := dao.conn.getDb(ctx, &UPSFuelSurchargeDO{}).Order("date DESC").Find(&surchargeList)
	if result.Error != nil {
		return nil, fmt.Errorf("gorm: %w", result.Error)
	}
	return surchargeList, nil
}
