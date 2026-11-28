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
	rate, err = dao.NewRateCardDAO(svc.db).Get(ctx, []dao.QueryForm{
		{Column: enum.ColRateCard_collectionId, Operator: enum.QueryOperatorTypeEqual, Value: collectionId},
		{Column: enum.ColRateCard_toCodeType, Operator: enum.QueryOperatorTypeEqual, Value: enum.RateToCodeTypeCountryAlpha2},
		{Column: enum.ColRateCard_toCode, Operator: enum.QueryOperatorTypeEqual, Value: countryAlpha2},
		{Column: enum.ColRateCard_weightFrom, Operator: enum.QueryOperatorTypeLte, Value: weight},
	}, []dao.OrderByForm{
		{Column: string(enum.RateCardColWeightFrom), IsDesc: true},
	})
	if err != nil {
		return nil, fmt.Errorf("get rate by country: %w", err)
	}

	if rate == nil {
		rate, err = dao.NewRateCardDAO(svc.db).Get(ctx, []dao.QueryForm{
			{Column: enum.ColRateCard_collectionId, Operator: enum.QueryOperatorTypeEqual, Value: collectionId},
			{Column: enum.ColRateCard_toCodeType, Operator: enum.QueryOperatorTypeEqual, Value: enum.RateToCodeTypeZone},
			{Column: enum.ColRateCard_toCode, Operator: enum.QueryOperatorTypeEqual, Value: zone},
			{Column: enum.ColRateCard_weightFrom, Operator: enum.QueryOperatorTypeLte, Value: weight},
		}, []dao.OrderByForm{
			{Column: string(enum.RateCardColWeightFrom), IsDesc: true},
		})
		if err != nil {
			return nil, fmt.Errorf("get rate by zone: %w", err)
		}
	}

	if rate == nil {
		rate, err = dao.NewRateCardDAO(svc.db).Get(ctx, []dao.QueryForm{
			{Column: enum.ColRateCard_collectionId, Operator: enum.QueryOperatorTypeEqual, Value: collectionId},
			{Column: enum.ColRateCard_toCodeType, Operator: enum.QueryOperatorTypeEqual, Value: enum.RateToCodeTypeCountryAlpha2},
			{Column: enum.ColRateCard_toCode, Operator: enum.QueryOperatorTypeEqual, Value: enum.RateCardWildcard},
			{Column: enum.ColRateCard_weightFrom, Operator: enum.QueryOperatorTypeLte, Value: weight},
		}, []dao.OrderByForm{
			{Column: string(enum.RateCardColWeightFrom), IsDesc: true},
		})
		if err != nil {
			return nil, fmt.Errorf("get rate by wildcard: %w", err)
		}
	}

	return rate, nil
}

func (svc *RateSvc) IsPercentageRateCard(rateCard *dao.RateCardDO) bool {
	return rateCard != nil && rateCard.PriceType != nil && enum.RateCardPriceType(*rateCard.PriceType) == enum.RateCardPriceTypePercentage
}

// percentage is a whole number (10 = 10%)
func (svc *RateSvc) CalculatePercentageCost(ratingAmt, percentage float64) (cost float64) {
	multiplier := decimal.NewFromInt(1).Add(decimal.NewFromFloat(percentage).Div(decimal.NewFromInt(100)))
	cost, _ = decimal.NewFromFloat(ratingAmt).Mul(multiplier).RoundUp(2).Float64()
	return cost
}

func (svc *RateSvc) CalculateCost(rateCard *dao.RateCardDO, weight float64) (cost float64) {
	freightCost := decimal.NewFromFloat(rateCard.PriceAmt)
	if rateCard.WeightTill == nil || rateCard.WeightFrom < *rateCard.WeightTill {
		freightCost = freightCost.Mul(decimal.NewFromFloat(weight)).RoundUp(2)
	}
	cost, _ = freightCost.Float64()
	return cost
}
