package invoicesvc

import (
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"shipme-invoice/internal/svc/customersvc"
	"shipme-invoice/internal/svc/filesvc"
	"shipme-invoice/internal/svc/fuelsvc"
	"strconv"
	"strings"
	"time"

	_ "image/png"

	"github.com/xuri/excelize/v2"
)

var (
	CSVInputFolderPath     = "/assets/input"
	CSVInputDoneFolderPath = "/assets/input/done"
	TemplatePath           = "/assets/config/template/invoice_template.xlsx"
	LogoPath               = "/assets/config/template/logo.png"
	InvoiceOutputFolder    = "/assets/output"
)

func Setup(path string) {
	CSVInputFolderPath = path + CSVInputFolderPath
	CSVInputDoneFolderPath = path + CSVInputDoneFolderPath
	TemplatePath = path + TemplatePath
	LogoPath = path + LogoPath
	InvoiceOutputFolder = path + InvoiceOutputFolder
}

func Generate() (err error) {
	// Open the folder
	folderPath := CSVInputFolderPath
	folder, err := os.Open(folderPath)
	if err != nil {
		return fmt.Errorf("open CSV input folder (%s): %w", folderPath, err)
	}
	defer folder.Close()

	// Read all files in the folder
	fileInfos, err := folder.Readdir(-1)
	if err != nil {
		return fmt.Errorf("read folder contents (%s): %w", folderPath, err)
	}

	// Iterate over the files
	csvFileNameList := []string{}
	invoiceMap := map[string]*Invoice{} // shipme account number -> invoice
	for _, fileInfo := range fileInfos {
		if fileInfo.IsDir() || filepath.Ext(fileInfo.Name()) != ".csv" {
			// skip non-csv file
			continue
		}

		csvFileNameList = append(csvFileNameList, fileInfo.Name())
		filePath := filepath.Join(CSVInputFolderPath, fileInfo.Name())
		fmt.Println("Reading Input File:", filePath)

		// Open the CSV file
		csvFile, err := os.Open(filePath)
		if err != nil {
			return fmt.Errorf("open CSV file (%s): %w", filePath, err)
		}
		defer csvFile.Close()

		// Create a new CSV reader
		reader := csv.NewReader(csvFile)
		err = parseCSVIntoModelInvoiceMap(invoiceMap, reader)
		if err != nil {
			return fmt.Errorf("parse CSV file to Excel Inovice (%s): %w", filePath, err)
		}
	}

	// generate excel invoice from invoiceMap
	err = generateExcelInvoiceFromModelInvoiceMap(invoiceMap)
	if err != nil {
		return fmt.Errorf("generate Excel Invoice: %w", err)
	}

	// move input invoice files to done folder
	_ = os.Mkdir(CSVInputDoneFolderPath, os.ModePerm)
	for _, csvFileName := range csvFileNameList {
		err = os.Rename(folderPath+"/"+csvFileName, CSVInputDoneFolderPath+"/"+csvFileName)
		if err != nil {
			return fmt.Errorf("move input CSV file to done folder (%s): %w", csvFileName, err)
		}
	}

	fmt.Println("Completed Successfully")
	return nil
}

// invoiceMap: shipme account number -> invoice
func parseCSVIntoModelInvoiceMap(invoiceMap map[string]*Invoice, reader *csv.Reader) (err error) {
	// Read and process the CSV records
	for {
		record, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return err
		}

		// skip INF record
		chargedType := strings.ToUpper(strings.TrimSpace(record[CSVIndexChargedType]))
		if chargedType == CSVChargedTypeINF {
			continue
		}

		// get shipme account number
		reference := record[CSVIndexRef]
		shipmeAcctNo := strings.TrimSpace(strings.Split(reference, "-")[0])

		// get / set invoice
		invoice, ok := invoiceMap[shipmeAcctNo]
		if !ok || invoice == nil {
			invoiceMap[shipmeAcctNo] = &Invoice{
				ShipmeAcctNo: shipmeAcctNo,
				ShipmentMap:  map[string]*Shipment{},
			}
			invoice = invoiceMap[shipmeAcctNo]
		}

		// get shipment number
		shipmentNumber := strings.TrimSpace(record[CSVIndexShipmentNo])
		shipment, ok := invoice.ShipmentMap[shipmentNumber]
		if !ok || shipment == nil {
			invoice.ShipmentMap[shipmentNumber] = &Shipment{
				ShipmentNumber:           shipmentNumber,
				ShipperAcctNo:            strings.TrimSpace(record[CSVIndexShipperAcctNo]),
				Currency:                 strings.TrimSpace(record[CSVIndexCurrency]),
				Zone:                     strings.TrimSpace(record[CSVIndexZone]),
				BillableWeight:           strings.TrimSpace(record[CSVIndexBillableWeight]),
				DestinationCountryAlpha2: strings.TrimSpace(record[CSVIndexDestination]),
			}
			shipment = invoice.ShipmentMap[shipmentNumber]
		}

		if shipment.ShipperAcctNo == "" {
			shipment.ShipperAcctNo = strings.TrimSpace(record[CSVIndexShipperAcctNo])
		}

		if shipment.Currency == "" {
			shipment.Currency = strings.TrimSpace(record[CSVIndexCurrency])
		}

		if shipment.ShipDate == nil {
			t, err := time.Parse("2006-01-02", strings.TrimSpace(record[CSVIndexShipDate]))
			if err != nil {
				return fmt.Errorf("parse shipment date (%s): %w", strings.TrimSpace(record[CSVIndexShipDate]), err)
			}
			shipment.ShipDate = &t
		}

		if shipment.Zone == "" {
			shipment.Zone = strings.TrimSpace(record[CSVIndexZone])
		}

		billableWeight, _ := strconv.ParseFloat(shipment.BillableWeight, 64)
		if shipment.BillableWeight == "" || billableWeight <= 0 {
			shipment.BillableWeight = strings.TrimSpace(record[CSVIndexBillableWeight])
		}

		if shipment.DestinationCountryAlpha2 == "" {
			shipment.DestinationCountryAlpha2 = strings.TrimSpace(record[CSVIndexDestination])
		}

		amount, _ := strconv.ParseFloat(strings.TrimSpace(record[CSVIndexBasicTierDiscount]), 64)
		if amount <= 0 {
			amount, _ = strconv.ParseFloat(strings.TrimSpace(record[CSVIndexNetCharges]), 64)
		}

		shipment.ChargeList = append(shipment.ChargeList, Charge{
			Title:  strings.TrimSpace(record[CSVIndexChargedTitle]),
			Type:   strings.TrimSpace(record[CSVIndexChargedType]),
			Amount: amount,
		})
	}

	return nil
}

func generateExcelInvoiceFromModelInvoiceMap(invoiceMap map[string]*Invoice) (err error) {
	currentTime := time.Now()
	outputFolder := InvoiceOutputFolder + "/" + currentTime.Format("20060102_150405")
	_ = os.Mkdir(outputFolder, os.ModePerm)

	for _, invoice := range invoiceMap {
		customer, err := customersvc.GetCustomer(invoice.ShipmeAcctNo)
		if err != nil {
			return fmt.Errorf("get customer: %w", err)
		}

		outputPath := fmt.Sprintf("%s/%s.xlsx", outputFolder, customer.ShipmeAcctNo) // TODO : get company name & invoice number??
		fmt.Println("Generating Excel Invoice:", outputPath)

		filesvc.Copy(TemplatePath, outputPath)

		// open an existing Excel file
		excel, err := excelize.OpenFile(outputPath)
		if err != nil {
			return fmt.Errorf("open excel file (%s): %w", outputPath, err)
		}

		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellInvoiceDate, time.Now().Format("02-Jan-06"))
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAccountNo, invoice.ShipmeAcctNo)
		// TODO: excel.SetCellValue(InvoiceTemplateSheet, ExcelCellInvoiceNo, "")
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellCompany, customer.CompanyName)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellName, customer.ContactName)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine1, customer.Address)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine2, customer.Address1)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine3, customer.Address2)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellInvoiceDueDate, time.Now().Add(7*24*time.Hour).Format("02-Jan-06"))

		// Set Shipments
		countOfShipment := len(invoice.ShipmentMap)
		countOfPage := (countOfShipment / ExcelShipmentPerPage) + 1
		totalFormula := "="
		for i := 0; i < countOfPage; i++ {
			copyTemplatePage(excel, i+1)

			page := fmt.Sprintf("%s%d", InvoicePageSheet, (i/ExcelShipmentPerPage)+1)
			column := ExcelShipmentTotalHiddenValueColumn
			totalFormula += fmt.Sprintf("SUM('%s'!%s:%s)+", page, column, column)
		}
		totalFormula = totalFormula[:len(totalFormula)-1]

		moveUPSPage(excel)

		i := 0
		for _, shipment := range invoice.ShipmentMap {
			err = addShipmentDetailsToExcelInvoice(excel, customer, shipment, i)
			if err != nil {
				return fmt.Errorf("add shipment details to excel invoice: %w", err)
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
			return fmt.Errorf("no shipment for invoice (%s): %w", outputPath, err)
		}

		excel.DeleteSheet(InvoiceTemplateSheet)

		// Save Excel
		if err = excel.Save(); err != nil {
			return fmt.Errorf("save excel file (%s): %w", outputPath, err)
		}
	}

	return nil
}

func addShipmentDetailsToExcelInvoice(excel *excelize.File, customer customersvc.Customer, shipment *Shipment, iOfShipment int) (err error) {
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
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDateRow), shipment.ShipDate.Format("02-Jan-06"))
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentShipmentNoRow), shipment.ShipmentNumber)
	zone, _ := strconv.ParseInt(shipment.Zone, 10, 64)
	excel.SetCellInt(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow), int(zone))
	billableWeight, _ := strconv.ParseFloat(shipment.BillableWeight, 64)
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentWeightRow), billableWeight, 1, 64)
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDestinationRow), shipment.DestinationCountryAlpha2)
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentRemarksRow), customer.Discount)

	additional := 0
	for _, charge := range shipment.ChargeList {
		if strings.ToUpper(charge.Type) == CSVChargedTypeFRT {
			lowerTitle := strings.ToLower(charge.Title)
			service := ""
			if strings.Contains(lowerTitle, UPSServiceKeywordSaver) {
				service = "UPSSaver"
			} else if strings.Contains(lowerTitle, UPSServiceKeywordExpress) {
				service = "UPSExpress"
			} else if strings.Contains(lowerTitle, UPSServiceKeywordExpedited) {
				service = "UPSExpedited"
			} else {
				return fmt.Errorf("unknown service: %s", charge.Title)
			}

			excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentServiceRow), service)
		} else if strings.Contains(strings.ToLower(charge.Title), strings.ToLower(UPSChargeKeywordDemand)) {
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), charge.Amount, 2, 64)
		} else if strings.Contains(strings.ToLower(charge.Title), strings.ToLower(UPSChargeKeywordFuel)) {
			// ignore fuel charge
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
	fuelPercentage := fuelsvc.GetFuelPercentage(*shipment.ShipDate)
	if fuelPercentage <= 0 {
		return fmt.Errorf("shipment (%s): %w", shipment.ShipmentNumber, errors.New("invalid fuel percentage"))
	}
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow), fuelPercentage, 4, 64)
	excel.SetCellFormula(
		page,
		fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow),
		fmt.Sprintf("=SUM(%s%d, %s%d:%s%d) * %s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow, ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow, ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional3Row, ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow),
	)

	return nil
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
}

func moveUPSPage(excel *excelize.File) {
	newSheet, _ := excel.NewSheet(InvoiceUPSSheet + "Copy")
	excel.CopySheet(InvoiceUPSSheetID, newSheet)
	excel.DeleteSheet(InvoiceUPSSheet)
	excel.SetSheetName(InvoiceUPSSheet+"Copy", InvoiceUPSSheet)
}
