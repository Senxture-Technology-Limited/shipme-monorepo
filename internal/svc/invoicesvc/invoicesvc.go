package invoicesvc

import (
	"archive/zip"
	"context"
	"errors"
	"fmt"
	"io"
	"math"
	"os"
	"path/filepath"
	"shipme-go/internal/constant"
	"shipme-go/internal/dao"
	"shipme-go/internal/model"
	"shipme-go/internal/svc/filesvc"
	"sort"
	"strconv"
	"strings"
	"time"

	_ "image/png"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/xuri/excelize/v2"
)

var (
	TemplatePath        = "/assets/template/invoice_template.xlsx"
	LogoPath            = "/assets/template/logo.png"
	InvoiceOutputFolder = "/assets/temp"
)

func Setup(path string) {
	TemplatePath = path + TemplatePath
	LogoPath = path + LogoPath
	InvoiceOutputFolder = path + InvoiceOutputFolder
}

func GenerateExcelInvoiceZipFromModelInvoiceMap(
	ctx context.Context,
	db dao.Dao,
	req model.HandleInvoiceGenerationReq,
) (zipFilePath string, err error) {
	invoiceMap := req.InvoiceMap
	customerMap := req.CustomerMap

	outputFolder := InvoiceOutputFolder + "/" + uuid.New().String()
	err = os.MkdirAll(outputFolder, os.ModePerm)
	if err != nil {
		return "", fmt.Errorf("create output folder: %w", err)
	}

	for _, invoice := range invoiceMap {
		shipmeAcctNo := invoice.ShipmeAcctNo
		if req.OverrideShipmeAcct != "" {
			shipmeAcctNo = req.OverrideShipmeAcct
		}

		customer, ok := customerMap[shipmeAcctNo]
		if !ok {
			shipmeAcctNo = "unknown-" + shipmeAcctNo
			customer = model.Customer{
				ShipmeAcctNo:    shipmeAcctNo,
				CompanyName:     "Unknown Company",
				Manager:         "Unknown Manager",
				PaymentTerm:     7,
				PaymentSchedule: "Unknown Payment Schedule",
				Status:          "Unknown Status",
				ByAcc:           "Unknown By Acc",
				CreditLimit:     "Unknown Credit Limit",
				SpecialRate:     "Unknown Special Rate",
				Discount:        "Unknown Discount",
				Email:           "Unknown Email",
				Email2:          "Unknown Email2",
				Email3:          "Unknown Email3",
				ContactNo:       "Unknown Contact No",
				ContactName:     "Unknown Contact Name",
				Address:         "Unknown Address",
				Address1:        "Unknown Address 1",
				Address2:        "Unknown Address 2",
				Address3:        "Unknown Address 3",
				Remark:          "Unknown Remark",
				RemarkFullName:  "Unknown Remark Full Name",
			}
		}

		outputPath := fmt.Sprintf("%s/%s.xlsx", outputFolder, shipmeAcctNo) // TODO : get company name & invoice number??

		filesvc.Copy(TemplatePath, outputPath)

		// open an existing Excel file
		excel, err := excelize.OpenFile(outputPath)
		if err != nil {
			return "", fmt.Errorf("open excel file (%s): %w", outputPath, err)
		}

		// TODO : implement invoice number also
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellInvoiceDate, time.Now().Format("02-Jan-06"))
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAccountNo, shipmeAcctNo)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellCompany, customer.CompanyName)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellName, customer.ContactName)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine1, customer.Address)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine2, customer.Address1)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine3, customer.Address2)

		term := customer.PaymentTerm
		if term <= 0 {
			term = 7
		}
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellInvoiceDueDate, time.Now().Add(time.Duration(term)*24*time.Hour).Format("02-Jan-06"))

		// Set Shipments
		countOfShipment := len(invoice.ShipmentMap)
		countOfPage := (countOfShipment + ExcelShipmentPerPage - 1) / ExcelShipmentPerPage
		totalFormula := "="
		for i := 0; i < countOfPage; i++ {
			copyTemplatePage(excel, i+1)

			page := fmt.Sprintf("%s%d", InvoicePageSheet, i+1)
			column := ExcelShipmentTotalHiddenValueColumn
			totalFormula += fmt.Sprintf("SUM('%s'!%s:%s)+", page, column, column)
		}
		totalFormula = totalFormula[:len(totalFormula)-1]

		moveUPSPage(excel)

		i := 0
		shipmentList := []model.Shipment{}
		for _, shipment := range invoice.ShipmentMap {
			shipmentList = append(shipmentList, shipment)
		}
		sort.Slice(shipmentList, func(i, j int) bool {
			if shipmentList[i].ShipDateUnixDay == shipmentList[j].ShipDateUnixDay {
				return shipmentList[i].ShipmentNumber < shipmentList[j].ShipmentNumber
			}
			return shipmentList[i].ShipDateUnixDay < shipmentList[j].ShipDateUnixDay
		})

		// Get Fuel Surcharge List
		upsFuelSurchargeList, err := db.GetFuelSurchargeList(ctx)
		if err != nil {
			return "", fmt.Errorf("db.GetFuelSurchargeList: %w", err)
		}

		// Get PSS Map
		pssList, err := db.GetVendorCountryPSSList(ctx, dao.VendorCountryPSSQuery{
			Vendor: constant.VendorUPS,
		})
		if err != nil {
			return "", fmt.Errorf("db.GetVendorCountryPSSList: %w", err)
		}
		pssMap := parsePssListToMap(pssList)

		for _, shipment := range shipmentList {
			err = addShipmentDetailsToExcelInvoice(excel, customer, shipment, i, req, upsFuelSurchargeList, pssMap)
			if err != nil {
				return "", fmt.Errorf("add shipment details to excel invoice: %w", err)
			}

			if i%ExcelShipmentPerPage == ExcelShipmentPerPage-1 || i == countOfShipment-1 {
				pageNo := (i / ExcelShipmentPerPage) + 1
				page := fmt.Sprintf("%s%d", InvoicePageSheet, pageNo)
				excel.SetCellFormula(page, ExcelCellTotalAmount, totalFormula)
				excel.SetCellFormula(page, ExcelCellTotalAmountBottom, totalFormula)
			}

			i++
		}

		if i == 0 {
			// no shipment
			return "", fmt.Errorf("no shipment for invoice (%s): %w", outputPath, err)
		}

		excel.DeleteSheet(InvoiceTemplateSheet)

		// Save Excel
		if err = excel.Save(); err != nil {
			return "", fmt.Errorf("save excel file (%s): %w", outputPath, err)
		}
	}

	// zip excel
	zipFilePath, err = zipExcel(outputFolder)
	if err != nil {
		return "", fmt.Errorf("zip excel (%s): %w", outputFolder, err)
	}

	// // remove output folder
	// err = os.RemoveAll(outputFolder)
	// if err != nil {
	// 	return nil, fmt.Errorf("remove output folder (%s): %w", outputFolder, err)
	// }

	return zipFilePath, nil
}

// return: map[country]map[service]map[deliveryType]pss
func parsePssListToMap(pssList []dao.VendorCountryPSS) (pssMap map[string]map[string]map[string]float64) {
	pssMap = map[string]map[string]map[string]float64{}
	for _, pss := range pssList {
		if _, ok := pssMap[pss.CountryAlpha2]; !ok {
			pssMap[pss.CountryAlpha2] = map[string]map[string]float64{}
		}
		if _, ok := pssMap[pss.CountryAlpha2][pss.Service]; !ok {
			pssMap[pss.CountryAlpha2][pss.Service] = map[string]float64{}
		}
		pssMap[pss.CountryAlpha2][pss.Service][pss.DeliveryType] = pss.PSS
	}
	return pssMap
}

func addShipmentDetailsToExcelInvoice(
	excel *excelize.File,
	customer model.Customer,
	shipment model.Shipment,
	iOfShipment int,
	req model.HandleInvoiceGenerationReq,
	fuelSurchargeList []dao.UPSFuelSurcharge,
	pssMap map[string]map[string]map[string]float64, // map[country]map[service]map[deliveryType]pss
) (err error) {
	iOfShipmentInPage := iOfShipment % ExcelShipmentPerPage
	pageNo := (iOfShipment / ExcelShipmentPerPage) + 1
	page := fmt.Sprintf("%s%d", InvoicePageSheet, pageNo)
	startRowNo := ExcelShipmentStartRowNo + iOfShipmentInPage*ExcelShipmentNeedsRows

	/*
	 *	Set Shipment Details Header
	 */
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentDateRow), "Date :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentShipmentNoRow), "Shipment No :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentZoneRow), "Zone :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentWeightRow), "Weight :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentServiceRow), "Service :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentDestinationRow), "Destination :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentRemarksRow), "Remark :")

	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentFreightCostRow), "Freight Cost :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), "Fuel Cost :")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), "Peak Season Surcharge :")
	// TODO: Additional Surcharge 1
	// TODO: Additional Surcharge 2:
	// TODO: Additional Surcharge 3:
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentTotalCostRow), "Total Cost :")

	/*
	 *	Set Shipment Details Value
	 */
	hkt, _ := time.LoadLocation("Asia/Hong_Kong")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDateRow), shipment.GetShipDate().In(hkt).Format("02-Jan-06"))
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentShipmentNoRow), shipment.ShipmentNumber)
	zone, _ := strconv.ParseInt(shipment.Zone, 10, 64)
	excel.SetCellInt(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow), int(zone))
	billableWeight := math.Max(shipment.BillableWeight, shipment.ActualWeight)
	if req.OverrideShipmeAcct == "" {
		billableWeight = math.Max(billableWeight, shipment.CustomerReportedWeight)
	}
	if isWeightRoundUpRequired(billableWeight) {
		billableWeight = math.Ceil(billableWeight)
	}
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentWeightRow), billableWeight, 1, 64)
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDestinationRow), shipment.DestinationCountryAlpha2)
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentRemarksRow), customer.Discount)

	additional := 0
	for _, charge := range shipment.ChargeList {
		if strings.ToUpper(charge.Type) == CSVChargedTypeFRT {
			lowerTitle := strings.ToLower(charge.Title)
			var service UPSService
			if strings.Contains(lowerTitle, UPSServiceKeywordSaver) {
				service = UPSServiceSaver
			} else if strings.Contains(lowerTitle, UPSServiceKeywordExpress) {
				service = UPSServiceExpress
			} else if strings.Contains(lowerTitle, UPSServiceKeywordExpedited) {
				service = UPSServiceExpedited
			} else {
				return fmt.Errorf("unknown service: %s", charge.Title)
			}

			// Calculate peak season surcharge
			isExport := shipment.DestinationCountryAlpha2 != "HK"
			deliveryType := "export"
			countryAlpha2 := shipment.DestinationCountryAlpha2
			if !isExport {
				deliveryType = "import"
				countryAlpha2 = shipment.FromCountryAlpha2
			}
			pssRate := pssMap[countryAlpha2][service.Code][deliveryType]
			pss := decimal.NewFromFloat(billableWeight).Mul(decimal.NewFromFloat(pssRate))
			pssAmount, _ := pss.Mul(decimal.NewFromFloat(req.PeakSeasonDiscountPercentage)).Div(decimal.NewFromInt(100)).Float64()
			if isWeightRoundUpRequired(billableWeight) {
				pssAmount = math.Ceil(pssAmount)
			}
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), pssAmount, 2, 64)

			excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentServiceRow), service.ExcelVal)
		} else if strings.Contains(strings.ToLower(charge.Title), strings.ToLower(UPSChargeKeywordFuel)) {
			// ignore fuel charge
		} else if strings.Contains(strings.ToLower(charge.Title), strings.ToLower(UPSChargeKeywordDemand)) {
			// ignore demand surcharge (same as peak season surcharge calculated above)
		} else if additional == 0 {
			excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentAdditional1Row), charge.Title)
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional1Row), charge.Amount, 2, 64)
			additional += 1
		} else if additional == 1 {
			excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentAdditional2Row), charge.Title)
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional2Row), charge.Amount, 2, 64)
			additional += 1
		} else if additional == 2 {
			excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentAdditional3Row), charge.Title)
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional3Row), charge.Amount, 2, 64)
			additional += 1
		} else {
			return fmt.Errorf("shipment (%s): %w", shipment.ShipmentNumber, errors.New("too many additional charges"))
		}
	}

	for i := additional; i < 3; i++ {
		excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentAdditional1Row+i), "Additional Charge:")
		excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional1Row+i), 0, 2, 64)
	}

	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow), fmt.Sprintf("=%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaTotalRow))
	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentTotalCostRow), fmt.Sprintf("=SUM(%s%d:%s%d)", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow, ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional3Row))

	/*
	 *	Set Formula
	 */
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentTotalHiddenHeaderColumn, startRowNo+ExcelShipmentTotalHiddenRow), "Total")
	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentTotalHiddenValueColumn, startRowNo+ExcelShipmentTotalHiddenRow), fmt.Sprintf("=%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentTotalCostRow))

	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaWeightRow), "重")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaZoneRow), "區")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaServiceRow), "Service")
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaTotalRow), "Total")

	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaWeightRow),
		fmt.Sprintf("=MATCH($%s%d,%s!$A$4:$A$3130,0)", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentWeightRow, InvoiceUPSSheet),
	)
	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaZoneRow),
		fmt.Sprintf("=MATCH($%s%d,%s!$B$3:$AL$3,0)", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow, InvoiceUPSSheet),
	)
	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaServiceRow),
		fmt.Sprintf("=MATCH($%s$%d&$%s$%d,%s!$B$1:$AL$1,0)", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentServiceRow, ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow, InvoiceUPSSheet),
	)
	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaTotalRow),
		fmt.Sprintf("=@INDEX(%s!B4:AL3130,%s%d,%s%d)", InvoiceUPSSheet, ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaWeightRow, ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaServiceRow),
	)

	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFuelHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), "燃油附加費")
	fuelPercentage := GetFuelPercentage(shipment.GetShipDate(), fuelSurchargeList)
	if fuelPercentage <= 0 {
		return fmt.Errorf("shipment (%s, %s): %w", shipment.ShipmentNumber, shipment.GetShipDate(), errors.New("invalid fuel percentage"))
	}
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow), fuelPercentage, 4, 64)
	excel.SetCellFormula(
		page,
		fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow),
		fmt.Sprintf("=SUM(%s%d, %s%d:%s%d) * %s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow, ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow, ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional3Row, ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow),
	)

	return nil
}

func GetFuelPercentage(t time.Time, fuelSurchargeList []dao.UPSFuelSurcharge) (surcharge float64) {
	sort.Slice(fuelSurchargeList, func(i, j int) bool {
		return fuelSurchargeList[i].Date > fuelSurchargeList[j].Date
	})

	year, month, day := t.Date()
	date := day + int(month)*100 + year*10000
	for _, s := range fuelSurchargeList {
		if date >= s.Date {
			return s.Percentage
		}
	}

	return -1
}

func copyTemplatePage(excel *excelize.File, pageNo int) {
	sheetName := fmt.Sprintf("%s%d", InvoicePageSheet, pageNo)
	newSheet, _ := excel.NewSheet(sheetName)
	excel.CopySheet(InvoiceTemplateSheetID, newSheet)
	excel.SetCellValue(sheetName, ExcelCellPage, fmt.Sprintf("Page %d", pageNo))
	err := excel.AddPicture(sheetName, ExcelCellLogo, LogoPath, nil)
	if err != nil {
		panic(err)
	}

	err = excel.SetDefinedName(&excelize.DefinedName{
		Name:     "_xlnm.Print_Area",
		RefersTo: fmt.Sprintf("%s!A:L", sheetName),
		Scope:    sheetName,
	})
	if err != nil {
		panic(err)
	}
}

func moveUPSPage(excel *excelize.File) {
	newSheet, _ := excel.NewSheet(InvoiceUPSSheet + "Copy")
	excel.CopySheet(InvoiceUPSSheetID, newSheet)
	excel.DeleteSheet(InvoiceUPSSheet)
	excel.SetSheetName(InvoiceUPSSheet+"Copy", InvoiceUPSSheet)
}

func zipExcel(path string) (zipFilePath string, err error) {
	folder, err := os.Open(path)
	if err != nil {
		return "", fmt.Errorf("open path (%s): %w", path, err)
	}
	defer folder.Close()

	// Create a new zip writer
	zipFilePath = path + ".zip"
	zipFile, err := os.Create(zipFilePath)
	if err != nil {
		return "", fmt.Errorf("create zip file (%s): %w", path+".zip", err)
	}
	defer zipFile.Close()

	zipWriter := zip.NewWriter(zipFile)
	defer zipWriter.Close()

	// Iterate over the files
	err = filepath.Walk(path, func(filePath string, fileInfo os.FileInfo, err error) error {
		if fileInfo.IsDir() || filepath.Ext(fileInfo.Name()) != ".xlsx" {
			// skip non-excel file
			return nil
		}

		// Open excel
		file, err := os.Open(filePath)
		if err != nil {
			return fmt.Errorf("open file (%s): %w", filePath, err)
		}
		defer file.Close()

		// write into zip
		fileInZip, err := zipWriter.Create(fileInfo.Name())
		if err != nil {
			return fmt.Errorf("create file in zip (%s): %w", fileInfo.Name(), err)
		}
		_, err = io.Copy(fileInZip, file)
		if err != nil {
			return fmt.Errorf("copy file into zip (%s): %w", fileInfo.Name(), err)
		}

		return nil
	})
	if err != nil {
		return "", fmt.Errorf("iterate path (%s): %w", path, err)
	}

	return zipFilePath, nil
}

func RemoveGeneratedZip(zipFilePath string) error {
	err := os.Remove(zipFilePath)
	if err != nil {
		return fmt.Errorf("remove file (%s): %w", zipFilePath, err)
	}

	folderPath := strings.ReplaceAll(zipFilePath, ".zip", "")
	err = os.RemoveAll(folderPath)
	if err != nil {
		return fmt.Errorf("remove folder (%s): %w", folderPath, err)
	}

	return nil
}

func isWeightRoundUpRequired(weight float64) bool {
	return weight > 20
}
