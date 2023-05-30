package invoicesvc

import (
	"encoding/csv"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"shipme-invoice/internal/svc/customersvc"
	"shipme-invoice/internal/svc/filesvc"
	"strconv"
	"strings"
	"time"

	"github.com/xuri/excelize/v2"
)

const (
	CSVInputFolderPath     = "./assets/input"
	CSVInputDoneFolderPath = "./assets/input/done"
	TemplatePath           = "./assets/config/template/invoice_template.xlsx"
	InvoiceOutputFolder    = "./assets/output"
)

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
				ShipDate:                 strings.TrimSpace(record[CSVIndexShipDate]),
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

		if shipment.ShipDate == "" {
			shipment.ShipDate = strings.TrimSpace(record[CSVIndexShipDate])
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

		shipment.ChargeList = append(shipment.ChargeList, Charge{
			Title:  strings.TrimSpace(record[CSVIndexChargedTitle]),
			Type:   strings.TrimSpace(record[CSVIndexChargedType]),
			Amount: strings.TrimSpace(record[CSVIndexNetCharges]),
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

		// Set Shipment
		shipmentDetailsRowNo := ExcelShipmentStartRowNo
		for _, shipment := range invoice.ShipmentMap {
			shipmentDetailsRowNo = addShipmentDetailsToExcelInvoice(excel, shipment, shipmentDetailsRowNo)
		}
		excel.InsertRows(InvoiceTemplateSheet, shipmentDetailsRowNo, 1)

		// Set Formula
		excel.SetCellFormula(InvoiceTemplateSheet, ExcelCellTotalAmount, fmt.Sprintf("=SUM(%s:%s)", ExcelShipmentTotalHiddenValueColumn, ExcelShipmentTotalHiddenValueColumn))

		// Save Excel
		if err = excel.Save(); err != nil {
			return fmt.Errorf("save excel file (%s): %w", outputPath, err)
		}
	}

	return nil
}

func addShipmentDetailsToExcelInvoice(excel *excelize.File, shipment *Shipment, startRowNo int) (nextStartRowNo int) {
	excel.InsertRows(InvoiceTemplateSheet, startRowNo, ExcelShipmentNeedsRows)
	amountMergeRowList := []int{ExcelShipmentFreightCostRow, ExcelShipmentFuelCostRow, ExcelShipmentPeakSeasonSurchargeRow, ExcelShipmentAdditional1Row, ExcelShipmentAdditional2Row, ExcelShipmentAdditional3Row, ExcelShipmentTotalCostRow}
	for _, row := range amountMergeRowList {
		excel.MergeCell(
			InvoiceTemplateSheet,
			fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+row),
			fmt.Sprintf("%s%d", ExcelShipmentAmountValueTillColumn, startRowNo+row),
		)
	}

	/*
	 *	Set Shipment Details Header
	 */
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentDateRow), "Date :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentShipmentNoRow), "Shipment No :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentZoneRow), "Zone :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentWeightRow), "Weight :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentServiceRow), "Service :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentDestinationRow), "Destination :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsHeaderColumn, startRowNo+ExcelShipmentRemarksRow), "Remark :")

	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentFreightCostRow), "Freight Cost :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), "Fuel Cost :")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), "Peak Season Surcharge :")
	// TODO: Additional Surcharge 1
	// TODO: Additional Surcharge 2:
	// TODO: Additional Surcharge 3:
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentTotalCostRow), "Total Cost :")

	/*
	 *	Set Shipment Details Value
	 */
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDateRow), shipment.ShipDate)
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentShipmentNoRow), shipment.ShipmentNumber)
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow), strings.TrimLeft(shipment.Zone, "0"))
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentWeightRow), shipment.BillableWeight)
	// TODO: excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentServiceRow), shipment.Service)
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDestinationRow), shipment.DestinationCountryAlpha2)
	// TODO: excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentRemarksRow), shipment.Remark)

	for i, charge := range shipment.ChargeList {
		amount, _ := strconv.ParseFloat(charge.Amount, 64)
		excel.SetCellFloat(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+i+1), amount, 2, 64)
	}
	// TODO: excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow), "Freight Cost :")
	// TODO: excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow), "Fuel Cost :")
	// TODO: excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), "Peak Season Surcharge :")
	// TODO: Additional Surcharge 1 :
	// TODO: Additional Surcharge 2 :
	// TODO: Additional Surcharge 3:
	excel.SetCellFormula(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentTotalCostRow), fmt.Sprintf("=SUM(%s%d:%s%d)", ExcelShipmentAmountValueColumn, startRowNo+1, ExcelShipmentAmountValueColumn, startRowNo+6))

	/*
	 *	Set Formula
	 */
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentTotalHiddenRow), "Total")
	excel.SetCellFormula(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentTotalHiddenRow), fmt.Sprintf("=%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentTotalCostRow))

	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaWeightRow), "重")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaZoneRow), "區")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaServiceRow), "Service")
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaHeaderColumn, startRowNo+ExcelShipmentFormulaTotalRow), "Total")

	excel.SetCellFormula(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaWeightRow),
		fmt.Sprintf("=MATCH($%s%d,UPS!$A$4:$A$3130,0)", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentWeightRow),
	)
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaZoneRow),
		fmt.Sprintf("=MATCH($%s%d,UPS!$B$3:$AL$3,0)", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow),
	)
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaServiceRow),
		fmt.Sprintf("=MATCH($%s$%d&$%s$%d,UPS!$B$1:$AL$1,0)", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentServiceRow, ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow),
	)
	excel.SetCellValue(InvoiceTemplateSheet, fmt.Sprintf("%s%d", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaTotalRow),
		fmt.Sprintf("=@INDEX(UPS!B4:AL3130,%s%d,%s%d)", ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaWeightRow, ExcelShipmentFormulaValueColumn, startRowNo+ExcelShipmentFormulaServiceRow),
	)

	return startRowNo + ExcelShipmentNeedsRows
}
