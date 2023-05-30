package customersvc

import (
	"fmt"
	"strings"

	"github.com/360EntSecGroup-Skylar/excelize"
)

var (
	_customerMap = map[string]*Customer{}
)

func SetUp(path string) (err error) {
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

		if len(row) <= 2 || row[ExcelColumnAccountNo] == "" || row[ExcelColumnCompany] == "" {
			continue
		}

		customer := &Customer{
			ShipmeAcctNo:   strings.ToUpper(strings.TrimSpace(row[ExcelColumnAccountNo])),
			CompanyName:    strings.TrimSpace(row[ExcelColumnCompany]),
			OpenAccDate:    strings.TrimSpace(row[ExcelColumnOpenDate]),
			Manager:        strings.TrimSpace(row[ExcelColumnManager]),
			PaymentTerm:    strings.TrimSpace(row[ExcelColumnPaymentTerm]),
			Status:         strings.TrimSpace(row[ExcelColumnStatus]),
			ByAcc:          strings.TrimSpace(row[ExcelColumnByAcc]),
			CreditLimit:    strings.TrimSpace(row[ExcelColumnCreditLimit]),
			SpecialRate:    strings.TrimSpace(row[ExcelColumnSpecialRate]),
			Discount:       strings.TrimSpace(row[ExcelColumnDiscount]),
			Email:          strings.TrimSpace(row[ExcelColumnEmail]),
			Email2:         strings.TrimSpace(row[ExcelColumnEmail2]),
			Email3:         strings.TrimSpace(row[ExcelColumnEmail3]),
			ContactNo:      strings.TrimSpace(row[ExcelColumnContactNo]),
			ContactName:    strings.TrimSpace(row[ExcelColumnContactName]),
			Address:        strings.TrimSpace(row[ExcelColumnAddress]),
			Address1:       strings.TrimSpace(row[ExcelColumnAddress1]),
			Address2:       strings.TrimSpace(row[ExcelColumnAddress2]),
			Address3:       strings.TrimSpace(row[ExcelColumnAddress3]),
			Remark:         strings.TrimSpace(row[ExcelColumnRemark]),
			RemarkFullName: strings.TrimSpace(row[ExcelColumnRemarkFullName]),
		}

		_customerMap[customer.ShipmeAcctNo] = customer
	}

	return nil
}

func GetCustomer(shipmeAcctNo string) (customer Customer, err error) {
	found := _customerMap[shipmeAcctNo]
	if found == nil {
		return Customer{}, fmt.Errorf("customer not found: %s", shipmeAcctNo)
	}
	return *found, nil
}
