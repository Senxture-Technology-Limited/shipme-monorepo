package ratesvc

import (
	"context"
	"fmt"
	"shipme-go/internal/constant/enum"
	"shipme-go/internal/dao"
	"shipme-go/internal/util/logger"

	"github.com/shopspring/decimal"
)

type RateSvc struct {
	db  dao.Connection
	log logger.Logger
}

func New(db dao.Connection, log logger.Logger) *RateSvc {
	return &RateSvc{db: db, log: log}
}

func (svc *RateSvc) MatchRateCard(ctx context.Context, collectionId, countryAlpha2 string, weight float64, zone string) (rate *dao.RateCardDO, err error) {
	rate, err = dao.NewRateCardDAO(svc.db).Get(ctx, []dao.QueryForm[enum.RateCardCol]{
		{Column: enum.RateCardColCollectionId, Operator: enum.QueryOperatorTypeEqual, Value: collectionId},
		{Column: enum.RateCardColToCodeType, Operator: enum.QueryOperatorTypeEqual, Value: enum.RateToCodeTypeCountryAlpha2},
		{Column: enum.RateCardColToCode, Operator: enum.QueryOperatorTypeEqual, Value: countryAlpha2},
		{Column: enum.RateCardColWeightFrom, Operator: enum.QueryOperatorTypeLte, Value: weight},
	}, []dao.OrderByForm{
		{Column: string(enum.RateCardColWeightFrom), IsDesc: true},
	})
	if err != nil {
		return nil, fmt.Errorf("get rate by country: %w", err)
	}

	if rate == nil {
		rate, err = dao.NewRateCardDAO(svc.db).Get(ctx, []dao.QueryForm[enum.RateCardCol]{
			{Column: enum.RateCardColCollectionId, Operator: enum.QueryOperatorTypeEqual, Value: collectionId},
			{Column: enum.RateCardColToCodeType, Operator: enum.QueryOperatorTypeEqual, Value: enum.RateToCodeTypeZone},
			{Column: enum.RateCardColToCode, Operator: enum.QueryOperatorTypeEqual, Value: zone},
			{Column: enum.RateCardColWeightFrom, Operator: enum.QueryOperatorTypeLte, Value: weight},
		}, []dao.OrderByForm{
			{Column: string(enum.RateCardColWeightFrom), IsDesc: true},
		})
		if err != nil {
			return nil, fmt.Errorf("get rate by zone: %w", err)
		}
	}

	return rate, nil
}

func (svc *RateSvc) CalculateCost(rateCard *dao.RateCardDO, weight float64) (cost float64) {
	freightCost := decimal.NewFromFloat(rateCard.PriceAmt)
	if rateCard.WeightTill == nil || rateCard.WeightFrom < *rateCard.WeightTill {
		freightCost = freightCost.Mul(decimal.NewFromFloat(weight)).RoundUp(2)
	}
	cost, _ = freightCost.Float64()
	return cost
}
