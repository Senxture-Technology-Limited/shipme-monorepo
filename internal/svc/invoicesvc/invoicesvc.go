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

	"github.com/360EntSecGroup-Skylar/excelize"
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

		// TODO: dunno why below cause some error on excel
		// shipmentDetailsRow := 18
		// excel.InsertRow(InvoiceTemplateSheet, shipmentDetailsRow)
		// excel.InsertRow(InvoiceTemplateSheet, shipmentDetailsRow)
		// excel.InsertRow(InvoiceTemplateSheet, shipmentDetailsRow)
		// excel.InsertRow(InvoiceTemplateSheet, shipmentDetailsRow)
		// excel.InsertRow(InvoiceTemplateSheet, shipmentDetailsRow)
		// shipmentDetailsRow += 5

		// Save Excel
		if err = excel.Save(); err != nil {
			return fmt.Errorf("save excel file (%s): %w", outputPath, err)
		}
	}

	return nil
}
