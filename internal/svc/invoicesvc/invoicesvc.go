package invoicesvc

import (
	"encoding/csv"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"shipme-invoice/internal/svc/filesvc"
	"strconv"
	"strings"
)

const (
	CSVInputFolderPath = "./assets/input"
	TemplatePath       = "./assets/config/invoice_template.xlsx"
)

func Generate() (failed []string, err error) {
	failed = []string{}

	// Open the folder
	folder, err := os.Open(CSVInputFolderPath)
	if err != nil {
		return failed, fmt.Errorf("failed to open CSV input folder: %w", err)
	}
	defer folder.Close()

	// Read all files in the folder
	fileInfos, err := folder.Readdir(-1)
	if err != nil {
		return failed, fmt.Errorf("Failed to read folder contents: %w", err)
	}

	// Iterate over the files
	for _, fileInfo := range fileInfos {
		if fileInfo.IsDir() || filepath.Ext(fileInfo.Name()) != ".csv" {
			// skip non-csv file
			continue
		}

		filePath := filepath.Join(CSVInputFolderPath, fileInfo.Name())
		fmt.Println("Reading file:", filePath)

		// Open the CSV file
		csvFile, err := os.Open(filePath)
		if err != nil {
			fmt.Println("Failed to open CSV file ("+filePath+"):", err)
			failed = append(failed, filePath)
			continue
		}
		defer csvFile.Close()

		// Create a new CSV reader
		reader := csv.NewReader(csvFile)
		err = generateExcelInvoiceFromCSV(reader)
		if err != nil {
			fmt.Println("Failed to parse CSV file to Excel Inovice ("+filePath+"):", err)
			failed = append(failed, filePath)
			continue
		}
	}

	return failed, nil
}

func generateExcelInvoiceFromCSV(reader *csv.Reader) (err error) {
	invoiceMap, err := parseCSVToModelInvoiceMap(reader)
	if err != nil {
		return fmt.Errorf("failed to parse CSV to model invoice: %w", err)
	}

	anyErr := err
	for _, invoice := range invoiceMap {
		b, _ := json.Marshal(&invoice)
		fmt.Println(string(b))

		// TODO:
		// err = generateExcelInvoiceFromModelInvoice(invoice)
		// if err != nil {
		// 	fmt.Printf("Failed to create Excel invoice (%s): %s\n", invoice.ShipmeAcctNo, err.Error())
		// 	anyErr = err
		// }
	}

	return anyErr
}

func parseCSVToModelInvoiceMap(reader *csv.Reader) (invoiceMap map[string]*Invoice, err error) {
	invoiceMap = map[string]*Invoice{} // shipme account number -> invoice

	// Read and process the CSV records
	for {
		record, err := reader.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			return map[string]*Invoice{}, err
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

	return invoiceMap, nil
}

func generateExcelInvoiceFromModelInvoice(invoice Invoice) (err error) {
	outputPath := fmt.Sprintf("./assets/output/%s.xlsx", invoice.ShipmeAcctNo) // TODO : get company name & invoice number??

	filesvc.Copy(TemplatePath, outputPath)

	// TODO : write invoice data to excel

	return nil
}
