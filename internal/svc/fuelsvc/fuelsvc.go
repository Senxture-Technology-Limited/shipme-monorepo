package fuelsvc

import (
	"fmt"
	"math/big"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/360EntSecGroup-Skylar/excelize"
)

var (
	_surchargeList = []Surcharge{}
)

type Surcharge struct {
	EffectiveStartDate int64
	Surcharge          float64
}

func Setup(path string) (err error) {
	fmt.Println("Reading Customer Config:", path)

	excel, err := excelize.OpenFile(path)
	if err != nil {
		return fmt.Errorf("open excel file (%s): %w", path, err)
	}

	rows, err := excel.Rows(ExcelSheetName)
	if err != nil {
		return fmt.Errorf("read excel rows: %w", err)
	}

	rows.Next()
	for rows.Next() {
		row := rows.Columns()
		fmt.Println(row)

		if len(row) < 2 || row[ExcelColumnEffectiveStartDate] == "" {
			continue
		}

		t, err := time.Parse("01-02-06", strings.TrimSpace(row[ExcelColumnEffectiveStartDate]))
		if err != nil {
			return fmt.Errorf("parse effective start date: %w", err)
		}

		surchargePercentage, err := strconv.ParseFloat(strings.TrimSuffix(strings.TrimSpace(row[ExcelColumnSurcharge]), "%"), 64)
		if err != nil {
			return fmt.Errorf("parse surcharge: %w", err)
		}
		surchargePercentageBigNum := new(big.Rat).SetFloat64(surchargePercentage)
		surcharge, _ := new(big.Rat).Quo(surchargePercentageBigNum, big.NewRat(100, 1)).Float64()

		_surchargeList = append(_surchargeList, Surcharge{
			EffectiveStartDate: t.Unix(),
			Surcharge:          surcharge,
		})
	}

	sort.Slice(_surchargeList, func(i, j int) bool {
		return _surchargeList[i].EffectiveStartDate > _surchargeList[j].EffectiveStartDate
	})

	fmt.Println(_surchargeList)

	return nil
}

func GetFuelPercentage(t time.Time) (surcharge float64) {
	for _, s := range _surchargeList {
		if t.Unix() > s.EffectiveStartDate {
			return s.Surcharge
		}
	}

	return -1
}
