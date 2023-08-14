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
	DAOImpl
}

func (dao *DAOImpl) UPSFuelSurchargeDAO() UPSFuelSurchargeDAO {
	return &UPSFuelSurchargeDAOImpl{DAOImpl: *dao}
}

func (dao *UPSFuelSurchargeDAOImpl) GetLatestOne(ctx context.Context) (*UPSFuelSurchargeDO, error) {
	surcharge := UPSFuelSurchargeDO{}
	result := dao.db.WithContext(ctx).Model(&surcharge).Order("date DESC").First(&surcharge)
	if result != nil {
		return nil, fmt.Errorf("gorm: %w", result.Error)
	}
	return &surcharge, nil
}

func (dao *UPSFuelSurchargeDAOImpl) GetList(ctx context.Context) ([]UPSFuelSurchargeDO, error) {
	surchargeList := []UPSFuelSurchargeDO{}
	result := dao.db.WithContext(ctx).Model(&UPSFuelSurchargeDO{}).Order("date DESC").Find(&surchargeList)
	if result.Error != nil {
		return nil, fmt.Errorf("gorm: %w", result.Error)
	}
	return surchargeList, nil
}
