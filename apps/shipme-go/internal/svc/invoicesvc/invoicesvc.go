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
	"shipme-go/internal/constant/enum"
	"shipme-go/internal/dao"
	"shipme-go/internal/model"
	"shipme-go/internal/svc/filesvc"
	"shipme-go/internal/svc/ratesvc"
	"shipme-go/internal/util/logger"
	"sort"
	"strconv"
	"strings"
	"time"
	"unicode"

	_ "image/png"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"github.com/xuri/excelize/v2"
	"golang.org/x/text/cases"
	"golang.org/x/text/language"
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
	db dao.Connection,
	goDB dao.Connection,
	req model.InvoiceGenerationReq,
) (zipFilePath string, err error) {
	invoiceMap := req.InvoiceMap

	outputFolder := InvoiceOutputFolder + "/" + uuid.New().String()
	err = os.MkdirAll(outputFolder, os.ModePerm)
	if err != nil {
		return "", fmt.Errorf("create output folder: %w", err)
	}

	pssList, err := dao.NewVendorCountryPSSDAO(db).GetList(ctx, dao.VendorCountryPSSQueryForm{})
	if err != nil {
		return "", fmt.Errorf("db.GetVendorCountryPSSList: %w", err)
	}
	pssMap := parsePssListToMap(pssList)
	vendorCountryZoneList, err := dao.NewVendorCountryZoneDAO(db).GetList(ctx, dao.VendorCountryZoneQueryForm{})
	if err != nil {
		return "", fmt.Errorf("db.GetVendorCountryZoneList: %w", err)
	}
	vendorCountryZoneMap := parseVendorCountryZoneListToMap(vendorCountryZoneList)

	for _, invoice := range invoiceMap {
		shipmeAcctNo := invoice.ShipmeAcctNo
		if req.OverrideShipmeAcct != "" {
			shipmeAcctNo = req.OverrideShipmeAcct
		}
		rateAssignmentAcctNo := shipmeAcctNo

		customer, err := dao.NewCustomerDAO(goDB).GetByAcctNo(ctx, shipmeAcctNo)
		if err != nil {
			return "", fmt.Errorf("get customer by acct no: %w", err)
		}
		if customer == nil {
			shipmeAcctNo = "unknown-" + sanitizeFileNameToken(shipmeAcctNo)
			customer = &dao.CustomerDO{
				AcctNo:             shipmeAcctNo,
				Company:            "Unknown Company",
				Manager:            "Unknown Manager",
				PaymentTermInDays:  7,
				PaymentSchedule:    "Unknown Payment Schedule",
				Status:             "Unknown Status",
				ByAcc:              "Unknown By Acc",
				CreditLimit:        "Unknown Credit Limit",
				ContactJsonListStr: "[]",
				AddressJsonStr:     "{\"line_1\": \"Unknown Address\",\"line_2\": \"Unknown Address 1\", \"line_2\": \"Unknown Address 2\",\"line_3\": \"Unknown Address 3\", }",
				Remarks:            "Unknown Remark",
			}
		}

		// Resolve assigned collections via group assignment → group members.
		groupAssignmentList, _, err := dao.NewRateCardGroupAssignmentDAO(db).List(ctx, []dao.QueryForm{
			{Column: enum.ColRateCardGroupAssignment_sourceType, Operator: enum.QueryOperatorTypeEqual, Value: enum.DiscountSourceTypeCustomer},
			{Column: enum.ColRateCardGroupAssignment_sourceId, Operator: enum.QueryOperatorTypeEqual, Value: rateAssignmentAcctNo},
		}, []dao.OrderByForm{}, nil)
		if err != nil {
			return "", fmt.Errorf("list rate card group assignment: %w", err)
		}
		assignedGroupIDList := []string{}
		groupIDSeen := map[string]bool{}
		for _, assignment := range groupAssignmentList {
			groupID := strings.TrimSpace(assignment.GroupID)
			if groupID == "" || groupIDSeen[groupID] {
				continue
			}
			groupIDSeen[groupID] = true
			assignedGroupIDList = append(assignedGroupIDList, groupID)
		}
		assignedCollectionIDList := []string{}
		if len(assignedGroupIDList) > 0 {
			memberList, _, err := dao.NewRateCardGroupMemberDAO(db).List(ctx, []dao.QueryForm{
				{
					Column:   enum.ColRateCardGroupMember_groupId,
					Operator: enum.QueryOperatorTypeIn,
					Value:    assignedGroupIDList,
				},
			}, []dao.OrderByForm{}, nil)
			if err != nil {
				return "", fmt.Errorf("list rate card group member: %w", err)
			}
			collectionIDSeen := map[string]bool{}
			for _, member := range memberList {
				collectionID := strings.TrimSpace(member.CollectionID)
				if collectionID == "" || collectionIDSeen[collectionID] {
					continue
				}
				collectionIDSeen[collectionID] = true
				assignedCollectionIDList = append(assignedCollectionIDList, collectionID)
			}
		}
		publicCollectionList, _, err := dao.NewRateCardCollectionDAO(db).List(ctx, []dao.QueryForm{{
			Column: enum.ColRateCardCollection_public, Operator: enum.QueryOperatorTypeEqual, Value: true,
		}}, []dao.OrderByForm{}, nil)
		if err != nil {
			return "", fmt.Errorf("list public rate card collection: %w", err)
		}
		assignedCollectionList := []dao.RateCardCollectionDO{}
		if len(assignedCollectionIDList) > 0 {
			assignedCollectionList, _, err = dao.NewRateCardCollectionDAO(db).List(ctx, []dao.QueryForm{
				{
					Column:   enum.ColRateCardCollection_collectionId,
					Operator: enum.QueryOperatorTypeIn,
					Value:    assignedCollectionIDList,
				},
			}, []dao.OrderByForm{}, nil)
			if err != nil {
				return "", fmt.Errorf("list rate card collection: %w", err)
			}
		}
		assignedTotal, assignedFreight := indexInvoiceRateCollections(assignedCollectionList)
		publicTotal, publicFreight := indexInvoiceRateCollections(publicCollectionList)
		rateLookup := invoiceRateLookup{
			assignedTotal:   assignedTotal,
			assignedFreight: assignedFreight,
			publicTotal:     publicTotal,
			publicFreight:   publicFreight,
		}

		// Get pss discount, and parse to map
		discountList, _, err := dao.NewDiscountAssignmentDAO(db).List(ctx, []dao.QueryForm{
			{Column: enum.ColDiscountAssignment_sourceType, Operator: enum.QueryOperatorTypeEqual, Value: enum.DiscountSourceTypeCustomer},
			{Column: enum.ColDiscountAssignment_sourceId, Operator: enum.QueryOperatorTypeEqual, Value: rateAssignmentAcctNo},
			{Column: enum.ColDiscountAssignment_targetType, Operator: enum.QueryOperatorTypeEqual, Value: enum.DiscountTargetTypePss},
		}, []dao.OrderByForm{}, nil)
		if err != nil {
			return "", fmt.Errorf("list discount assignment: %w", err)
		}
		discountMap := map[string]dao.DiscountAssignmentDO{}
		for _, discount := range discountList {
			discountMap[discountKey(discount.Vendor, discount.TargetID)] = discount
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
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellCompany, customer.Company)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellName, customer.GetContactName())
		customerAddress := customer.GetAddress()
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine1, customerAddress.Line1)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine2, customerAddress.Line2)
		excel.SetCellValue(InvoiceTemplateSheet, ExcelCellAddressLine3, customerAddress.Line3)

		term := customer.PaymentTermInDays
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
		fuelSurchargeMap := map[string][]dao.UPSFuelSurchargeDO{}
		fuelSurchargeDAO := dao.NewUPSFuelSurchargeDAO(db)
		for _, vendor := range []string{"ups", "dhl", "fedex"} {
			fuelSurchargeList, err := fuelSurchargeDAO.GetList(ctx, vendor)
			if err != nil {
				return "", fmt.Errorf("db.GetFuelSurchargeList (%s): %w", vendor, err)
			}
			fuelSurchargeMap[vendor] = fuelSurchargeList
		}

		totalAdditional := 0
		for _, shipment := range shipmentList {
			additional, err := addShipmentDetailsToExcelInvoice(db, excel, customer, shipment, i, req, fuelSurchargeMap, rateLookup, discountMap, pssMap, vendorCountryZoneMap, totalAdditional)
			if err != nil {
				return "", fmt.Errorf("add shipment details to excel invoice: %w", err)
			}
			totalAdditional += additional

			if i%ExcelShipmentPerPage == ExcelShipmentPerPage-1 || i == countOfShipment-1 {
				// Fill Sheet Info for Shipment
				pageNo := (i / ExcelShipmentPerPage) + 1
				page := fmt.Sprintf("%s%d", InvoicePageSheet, pageNo)
				excel.SetCellFormula(page, ExcelCellTotalAmount, totalFormula)
				excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelCellTotalAmountBottomCol, ExcelCellTotalAmountBottomRow+totalAdditional), totalFormula)
				totalAdditional = 0
			}

			i++
		}

		if i == 0 {
			// no shipment
			return "", fmt.Errorf("no shipment for invoice (%s): %w", outputPath, err)
		}

		// Delete Template Sheet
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

// return: map[vendor]map[country]map[service]map[deliveryType]pss
func parsePssListToMap(pssList []dao.VendorCountryPSSDO) (pssMap map[string]map[string]map[string]map[string]float64) {
	pssMap = map[string]map[string]map[string]map[string]float64{}
	for _, pss := range pssList {
		vendor := strings.ToLower(strings.TrimSpace(pss.Vendor))
		country := strings.ToUpper(strings.TrimSpace(pss.CountryAlpha2))
		service := strings.TrimSpace(pss.Service)
		deliveryType := strings.ToLower(strings.TrimSpace(pss.DeliveryType))
		if vendor == "" || country == "" || service == "" || deliveryType == "" {
			continue
		}
		if _, ok := pssMap[vendor]; !ok {
			pssMap[vendor] = map[string]map[string]map[string]float64{}
		}
		if _, ok := pssMap[vendor][country]; !ok {
			pssMap[vendor][country] = map[string]map[string]float64{}
		}
		if _, ok := pssMap[vendor][country][service]; !ok {
			pssMap[vendor][country][service] = map[string]float64{}
		}
		pssMap[vendor][country][service][deliveryType] = pss.PSS
	}
	return pssMap
}

// return: map[vendor]map[country]map[deliveryType]zoneCode
func parseVendorCountryZoneListToMap(zoneList []dao.VendorCountryZoneDO) (zoneMap map[string]map[string]map[string]string) {
	zoneMap = map[string]map[string]map[string]string{}
	for _, zone := range zoneList {
		vendor := strings.ToLower(strings.TrimSpace(zone.Vendor))
		country := strings.ToUpper(strings.TrimSpace(zone.CountryAlpha2))
		deliveryType := strings.ToLower(strings.TrimSpace(zone.DeliveryType))
		zoneCode := strings.TrimSpace(zone.ZoneCode)
		if vendor == "" || country == "" || deliveryType == "" || zoneCode == "" {
			continue
		}
		if _, ok := zoneMap[vendor]; !ok {
			zoneMap[vendor] = map[string]map[string]string{}
		}
		if _, ok := zoneMap[vendor][country]; !ok {
			zoneMap[vendor][country] = map[string]string{}
		}
		zoneMap[vendor][country][deliveryType] = zoneCode
	}
	return zoneMap
}

func getVendorCountryZone(
	zoneMap map[string]map[string]map[string]string,
	vendor string,
	countryAlpha2 string,
	deliveryType string,
) (string, bool) {
	vendor = strings.ToLower(strings.TrimSpace(vendor))
	countryAlpha2 = strings.ToUpper(strings.TrimSpace(countryAlpha2))
	deliveryType = strings.ToLower(strings.TrimSpace(deliveryType))
	if vendor == "" || countryAlpha2 == "" || deliveryType == "" {
		return "", false
	}
	zoneCode, ok := zoneMap[vendor][countryAlpha2][deliveryType]
	return zoneCode, ok
}

func calculatePSSAmount(
	pssMap map[string]map[string]map[string]map[string]float64,
	discountMap map[string]dao.DiscountAssignmentDO,
	vendor string,
	service string,
	deliveryType string,
	fromCountryAlpha2 string,
	destinationCountryAlpha2 string,
	zone string,
	billableWeight float64,
) (amount float64, ok bool) {
	vendor = strings.ToLower(strings.TrimSpace(vendor))
	service = strings.TrimSpace(service)
	deliveryType = strings.ToLower(strings.TrimSpace(deliveryType))
	countryAlpha2 := strings.ToUpper(strings.TrimSpace(destinationCountryAlpha2))
	if deliveryType == "import" {
		countryAlpha2 = strings.ToUpper(strings.TrimSpace(fromCountryAlpha2))
	}
	if vendor == "" || service == "" || deliveryType == "" || countryAlpha2 == "" {
		return 0, false
	}

	pssRate, ok := pssMap[vendor][countryAlpha2][service][deliveryType]
	if !ok {
		return 0, false
	}

	pss := decimal.NewFromFloat(pssRate).Mul(decimal.NewFromFloat(billableWeight)).RoundUp(2)
	if vendor == "fedex" && pss.GreaterThan(decimal.Zero) && pss.LessThan(decimal.NewFromFloat(7.8)) {
		pss = decimal.NewFromFloat(7.8)
	}

	targetList := []string{}
	zone = strings.TrimSpace(zone)
	if zone != "" {
		targetList = append(targetList, strings.Join([]string{"zone", zone, deliveryType}, ";"))
	}
	targetList = append(targetList, strings.Join([]string{"country", countryAlpha2, deliveryType}, ";"))
	for _, target := range targetList {
		if discount, ok := discountMap[discountKey(vendor, target)]; ok {
			pss = pss.Mul(decimal.NewFromInt(1).Sub(decimal.NewFromFloat(discount.Discount))).RoundUp(2)
			break
		}
	}

	amount, _ = pss.Float64()
	return amount, true
}

func discountKey(vendor, targetID string) string {
	return strings.Join([]string{strings.ToLower(strings.TrimSpace(vendor)), strings.TrimSpace(targetID)}, ";")
}

func shouldIgnoreCalculatedDemandCharge(title string) bool {
	lowerTitle := strings.ToLower(strings.TrimSpace(title))
	return strings.Contains(lowerTitle, strings.ToLower(UPSChargeKeywordDemand)) &&
		!strings.Contains(lowerTitle, "additional handling")
}

func rateCollectionKey(vendor, service, deliveryType, packageType string) string {
	return strings.Join([]string{
		strings.ToLower(strings.TrimSpace(vendor)),
		strings.TrimSpace(service),
		strings.ToLower(strings.TrimSpace(deliveryType)),
		normalizeRatePackageType(packageType),
	}, ";")
}

func normalizeRatePackageType(packageType string) string {
	packageType = strings.TrimSpace(packageType)
	if packageType == "" || strings.EqualFold(packageType, "YOUR_PACKAGING") {
		return ""
	}
	return packageType
}

type invoiceRateLookup struct {
	assignedTotal   map[string]dao.RateCardCollectionDO
	assignedFreight map[string]dao.RateCardCollectionDO
	publicTotal     map[string]dao.RateCardCollectionDO
	publicFreight   map[string]dao.RateCardCollectionDO
}

type invoiceRateCandidate struct {
	collection dao.RateCardCollectionDO
	isTotal    bool
}

func indexInvoiceRateCollections(collections []dao.RateCardCollectionDO) (totalMap, freightMap map[string]dao.RateCardCollectionDO) {
	totalMap = map[string]dao.RateCardCollectionDO{}
	freightMap = map[string]dao.RateCardCollectionDO{}
	for _, collection := range collections {
		key := rateCollectionKey(collection.Vendor, collection.VendorService, collection.DeliveryType, collection.PackageType)
		if collection.CollectionType == string(enum.RateCardCollectionTypeTotal) {
			totalMap[key] = collection
		} else {
			freightMap[key] = collection
		}
	}
	return totalMap, freightMap
}

// Assigned cards are tried before public cards. Within each source, total is tried before freight,
// and an exact delivery type is tried before the wildcard one.
func invoiceRateCandidates(lookup invoiceRateLookup, vendor, service, deliveryType, packageType string) []invoiceRateCandidate {
	var candidates []invoiceRateCandidate
	for _, source := range []struct {
		total   map[string]dao.RateCardCollectionDO
		freight map[string]dao.RateCardCollectionDO
	}{
		{lookup.assignedTotal, lookup.assignedFreight},
		{lookup.publicTotal, lookup.publicFreight},
	} {
		for _, collectionDeliveryType := range []string{deliveryType, enum.RateCardWildcard} {
			if collection := findRateCollection(source.total, vendor, service, collectionDeliveryType, packageType); (collection != dao.RateCardCollectionDO{}) {
				candidates = append(candidates, invoiceRateCandidate{collection: collection, isTotal: true})
			}
		}
		for _, collectionDeliveryType := range []string{deliveryType, enum.RateCardWildcard} {
			if collection := findRateCollection(source.freight, vendor, service, collectionDeliveryType, packageType); (collection != dao.RateCardCollectionDO{}) {
				candidates = append(candidates, invoiceRateCandidate{collection: collection, isTotal: false})
			}
		}
	}
	return candidates
}

func findRateCollection(
	collectionMap map[string]dao.RateCardCollectionDO,
	vendor string,
	service string,
	deliveryType string,
	packageType string,
) dao.RateCardCollectionDO {
	collection := collectionMap[rateCollectionKey(vendor, service, deliveryType, packageType)]
	if (collection != dao.RateCardCollectionDO{}) || normalizeRatePackageType(packageType) == "" {
		return collection
	}
	return collectionMap[rateCollectionKey(vendor, service, deliveryType, "")]
}

func totalRateCardFreightFormula(totalCost float64, startRowNo int) string {
	return fmt.Sprintf(
		"=ROUNDUP(%f + SUM(INDIRECT(\"%s%d:%s\"&(%s%d - 1))) * %s%d, 2)",
		totalCost,
		ExcelShipmentAmountValueColumn,
		startRowNo+ExcelShipmentAdditional1Row,
		ExcelShipmentAmountValueColumn,
		ExcelShipmentTotalHiddenValueColumn,
		startRowNo+ExcelShipmentTotalCellHiddenRow,
		ExcelShipmentFuelValueColumn,
		startRowNo+ExcelShipmentFuelCostRow,
	)
}

func addShipmentDetailsToExcelInvoice(
	db dao.Connection,
	excel *excelize.File,
	customer *dao.CustomerDO,
	shipment model.Shipment,
	iOfShipment int,
	req model.InvoiceGenerationReq,
	fuelSurchargeMap map[string][]dao.UPSFuelSurchargeDO,
	rateLookup invoiceRateLookup,
	discountMap map[string]dao.DiscountAssignmentDO,
	pssMap map[string]map[string]map[string]map[string]float64, // map[vendor]map[country]map[service]map[deliveryType]pss
	vendorCountryZoneMap map[string]map[string]map[string]string, // map[vendor]map[country]map[deliveryType]zone
	prevAdditional int,
) (additional int, err error) {
	iOfShipmentInPage := iOfShipment % ExcelShipmentPerPage
	pageNo := (iOfShipment / ExcelShipmentPerPage) + 1
	page := fmt.Sprintf("%s%d", InvoicePageSheet, pageNo)
	startRowNo := ExcelShipmentStartRowNo + iOfShipmentInPage*ExcelShipmentNeedsRows + prevAdditional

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
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), "Surge Fee - Com :")

	/*
	 *	Set Shipment Details Value
	 */
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDateRow), shipment.GetShipDate().Format("02-Jan-06"))
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentShipmentNoRow), shipment.ShipmentNumber)
	deliveryType := getDeliveryType(shipment)
	vendorForRate := strings.ToLower(strings.TrimSpace(shipment.Vendor))
	if vendorForRate == "" {
		vendorForRate = string(enum.VendorUps)
	}
	zoneCode := strings.TrimSpace(shipment.Zone)
	if dbZoneCode, ok := getVendorCountryZone(vendorCountryZoneMap, vendorForRate, shipment.DestinationCountryAlpha2, deliveryType); ok {
		zoneCode = dbZoneCode
	}

	zone, zoneErr := strconv.Atoi(zoneCode)
	zoneForRate := zoneCode
	if zoneErr == nil {
		excel.SetCellInt(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow), zone)
		zoneForRate = strconv.Itoa(zone)
	} else {
		excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentZoneRow), zoneCode)
	}
	isUPSShipment := strings.EqualFold(shipment.Vendor, string(enum.VendorUps)) || shipment.Vendor == ""
	billableWeight := calculateInvoiceWeight(shipment)
	billableWeight = roundBillableWeight(billableWeight, isUPSShipment)
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentWeightRow), billableWeight, 1, 64)
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentDestinationRow), shipment.DestinationCountryAlpha2)
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentRemarksRow), customer.Discount)

	var service UPSService
	isUPSServiceDetected := false
	rateServiceCode := strings.TrimSpace(shipment.ServiceCode)
	serviceLabel := ""
	carrierFreightCharge := 0.0
	carrierFuelCharge := 0.0
	isPSSCalculated := false
	if isUPSShipment && rateServiceCode != "" {
		switch rateServiceCode {
		case UPSServiceSaver.Code:
			service = UPSServiceSaver
			isUPSServiceDetected = true
		case UPSServiceExpress.Code:
			service = UPSServiceExpress
			isUPSServiceDetected = true
		case UPSServiceExpedited.Code:
			service = UPSServiceExpedited
			isUPSServiceDetected = true
		}
	}

	fuelSurchargeList := fuelSurchargeMap[vendorForRate]
	if !isUPSShipment && rateServiceCode != "" {
		if pssAmount, ok := calculatePSSAmount(pssMap, discountMap, vendorForRate, rateServiceCode, deliveryType, shipment.FromCountryAlpha2, shipment.DestinationCountryAlpha2, zoneForRate, billableWeight); ok {
			isPSSCalculated = true
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), pssAmount, 2, 64)
		}
	}

	for _, charge := range shipment.ChargeList {
		lowerTitle := strings.ToLower(charge.Title)
		if strings.ToUpper(charge.Type) == CSVChargedTypeFRT {
			carrierFreightCharge += charge.Amount
			if strings.Contains(lowerTitle, UPSServiceKeywordSaver) {
				service = UPSServiceSaver
				isUPSServiceDetected = true
				rateServiceCode = service.Code
			} else if strings.Contains(lowerTitle, UPSServiceKeywordExpress) {
				service = UPSServiceExpress
				isUPSServiceDetected = true
				rateServiceCode = service.Code
			} else if strings.Contains(lowerTitle, UPSServiceKeywordExpedited) {
				service = UPSServiceExpedited
				isUPSServiceDetected = true
				rateServiceCode = service.Code
			}
			if !isUPSShipment || !isUPSServiceDetected {
				if shipment.Remarks != "" && serviceLabel == "" {
					serviceLabel = formatServiceLabel(shipment, deliveryType, shipment.Remarks)
				}
				continue
			}

			if pssAmount, ok := calculatePSSAmount(pssMap, discountMap, vendorForRate, service.Code, deliveryType, shipment.FromCountryAlpha2, shipment.DestinationCountryAlpha2, strconv.Itoa(zone), billableWeight); ok {
				isPSSCalculated = true
				excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), pssAmount, 2, 64)
			}

			serviceLabel = formatServiceLabel(shipment, deliveryType, service.ExcelVal)
		} else if strings.Contains(lowerTitle, strings.ToLower(UPSChargeKeywordFuel)) {
			carrierFuelCharge += charge.Amount
		} else if isPSSCalculated && shouldIgnoreCalculatedDemandCharge(charge.Title) {
			// ignore demand surcharge (same as peak season surcharge calculated above)
		} else if strings.HasPrefix(lowerTitle, strings.ToLower(UPSChargeKeywordSurgeEmergencyFee)) {
			// ignore surge emergency fee (all vendors)
		} else if isPSSCalculated && strings.Contains(lowerTitle, strings.ToLower(UPSChargeKeywordSurgeFee)) {
			// ignore surge fee (same as peak season surcharge calculated above)
		} else if strings.Contains(lowerTitle, "base discount") || strings.Contains(lowerTitle, "automation bonus") {
			// ignore carrier discount rows that should not appear as additional charges
		} else if strings.Contains(lowerTitle, "freight") || strings.Contains(lowerTitle, "weight charge") {
			carrierFreightCharge += charge.Amount
		} else {
			excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentAdditional1Row+additional), formatAdditionalChargeLabel(shipment, charge.Title))
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional1Row+additional), charge.Amount, 2, 64)
			additional += 1
			if additional > 3 {
				excel.InsertRows(page, startRowNo+ExcelShipmentAdditional1Row+additional, 1)
				style, _ := excel.GetCellStyle(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional1Row+additional-1))
				cell := fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional1Row+additional)
				excel.SetCellStyle(page, cell, cell, style)
			}
		}
	}

	for i := additional; i < 3; i++ {
		excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentAdditional1Row+i), "Additional Charge:")
		excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentAdditional1Row+i), 0, 2, 64)
	}
	if additional > 3 {
		additional -= 3
	} else {
		additional = 0
	}

	if serviceLabel == "" && shipment.Remarks != "" {
		serviceLabel = formatServiceLabel(shipment, deliveryType, shipment.Remarks)
	}
	if serviceLabel != "" {
		if packageType := strings.TrimSpace(shipment.PackageType); packageType != "" && !strings.EqualFold(packageType, "YOUR_PACKAGING") {
			serviceLabel = fmt.Sprintf("%s - %s", serviceLabel, packageType)
		}
		excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentDetailsValueColumn, startRowNo+ExcelShipmentServiceRow), serviceLabel)
	}

	/*
	 *	Set Formula
	 */
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentTotalHiddenHeaderColumn, startRowNo+ExcelShipmentTotalHiddenRow), "Total")
	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentTotalHiddenValueColumn, startRowNo+ExcelShipmentTotalHiddenRow), fmt.Sprintf("=INDIRECT(\"%s\" & %s%d)", ExcelShipmentAmountValueColumn, ExcelShipmentTotalHiddenValueColumn, startRowNo+ExcelShipmentTotalCellHiddenRow))

	shipmentOrder, err := getShipmentOrderByTrackNo(db, shipment.ShipmentNumber)
	if err != nil {
		return 0, fmt.Errorf("shipment (%s, %s): %w", shipment.ShipmentNumber, shipment.GetShipDate(), err)
	}
	orderRatingAmt, hasOrderRating := shipmentOrderRatingAmt(shipmentOrder)

	hasRateService := strings.TrimSpace(rateServiceCode) != ""
	isRateCardFound := false
	isPercentagePriced := false
	if hasRateService {
		rateSvc := ratesvc.New(db, logger.New())
		candidates := invoiceRateCandidates(rateLookup, vendorForRate, rateServiceCode, deliveryType, shipment.PackageType)
		unmatchedFreightCollection := false
		for _, candidate := range candidates {
			rateCard, err := rateSvc.MatchRateCard(context.Background(), candidate.collection.CollectionID, shipment.DestinationCountryAlpha2, billableWeight, zoneForRate)
			if err != nil {
				return 0, fmt.Errorf("shipment (%s, %s): %w", shipment.ShipmentNumber, shipment.GetShipDate(), err)
			}
			if rateCard == nil {
				if !candidate.isTotal {
					unmatchedFreightCollection = true
				}
				continue
			}

			isRateCardFound = true
			if rateSvc.IsPercentageRateCard(rateCard) {
				isPercentagePriced = true
				if !hasOrderRating {
					setPercentageFreightToExcel(excel, page, startRowNo, isUPSShipment, nil)
				} else {
					cost := rateSvc.CalculatePercentageCost(orderRatingAmt, rateCard.PriceAmt)
					setPercentageFreightToExcel(excel, page, startRowNo, isUPSShipment, &cost)
				}
				break
			}
			if candidate.isTotal {
				totalCost := rateSvc.CalculateCost(rateCard, billableWeight)
				excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow), totalRateCardFreightFormula(totalCost, startRowNo))
				excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow), 0, 10, 64)
				excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), 0, 10, 64)

				fuelLabel := "Fuel Surcharge"
				if isUPSShipment {
					fuelLabel = "燃油附加費"
				}
				excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFuelHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), fuelLabel)
				fuelPercentage := GetFuelPercentage(shipment.GetShipDate(), fuelSurchargeList)
				if fuelPercentage <= 0 {
					return 0, fmt.Errorf("shipment (%s, %s): %w", shipment.ShipmentNumber, shipment.GetShipDate(), errors.New("invalid fuel percentage"))
				}
				excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow), fuelPercentage, 4, 64)
			} else {
				freightCost := rateSvc.CalculateCost(rateCard, billableWeight)
				if !isUPSShipment {
					excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow), freightCost, 2, 64)
				} else {
					excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow), freightCost, 10, 64)
				}
				fuelLabel := "Fuel Surcharge"
				if isUPSShipment {
					fuelLabel = "燃油附加費"
				}
				excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFuelHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), fuelLabel)
				fuelPercentage := GetFuelPercentage(shipment.GetShipDate(), fuelSurchargeList)
				if fuelPercentage <= 0 {
					return 0, fmt.Errorf("shipment (%s, %s): %w", shipment.ShipmentNumber, shipment.GetShipDate(), errors.New("invalid fuel percentage"))
				}
				excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow), fuelPercentage, 4, 64)
				excel.SetCellFormula(
					page,
					fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow),
					fmt.Sprintf("=SUM(%s%d, INDIRECT(\"%s%d:%s\"&(%s%d - 1))) * %s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow, ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow, ExcelShipmentAmountValueColumn, ExcelShipmentTotalHiddenValueColumn, startRowNo+ExcelShipmentTotalCellHiddenRow, ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow),
				)
			}
			break
		}
		if !isRateCardFound && unmatchedFreightCollection && isUPSShipment {
			excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow), "=1/0")
			excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFuelHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), "燃油附加費")
			fuelPercentage := GetFuelPercentage(shipment.GetShipDate(), fuelSurchargeList)
			if fuelPercentage <= 0 {
				return 0, fmt.Errorf("shipment (%s, %s): %w", shipment.ShipmentNumber, shipment.GetShipDate(), errors.New("invalid fuel percentage"))
			}
			excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow), fuelPercentage, 4, 64)
			excel.SetCellFormula(
				page,
				fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow),
				fmt.Sprintf("=SUM(%s%d, INDIRECT(\"%s%d:%s\"&(%s%d - 1))) * %s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow, ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow, ExcelShipmentAmountValueColumn, ExcelShipmentTotalHiddenValueColumn, startRowNo+ExcelShipmentTotalCellHiddenRow, ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow),
			)
		}
	}

	if !isPercentagePriced && ((isUPSShipment && !isUPSServiceDetected) || (!isUPSShipment && !isRateCardFound)) {
		excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow), carrierFreightCharge, 2, 64)
		excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFuelHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), "Fuel Surcharge")
		excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow), 0, 4, 64)
		excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow), carrierFuelCharge, 2, 64)
	}
	/*
	 *	Set Total
	 */

	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentAmountHeaderColumn, startRowNo+ExcelShipmentTotalCostRow+additional), "Total Cost :")
	excel.SetCellFormula(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentTotalCostRow+additional), fmt.Sprintf("=SUM(INDIRECT(\"%s%d:%s\"&(%s%d-1)))", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow, ExcelShipmentAmountValueColumn, ExcelShipmentTotalHiddenValueColumn, startRowNo+ExcelShipmentTotalCellHiddenRow))
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentTotalHiddenValueColumn, startRowNo+ExcelShipmentTotalCellHiddenRow), fmt.Sprintf("%d", startRowNo+ExcelShipmentAdditional3Row+additional+1))

	return additional, nil
}

func getShipmentOrderByTrackNo(db dao.Connection, trackNo string) (*dao.ShipmentOrderDO, error) {
	trackNo = strings.TrimSpace(trackNo)
	if trackNo == "" {
		return nil, nil
	}
	order, err := dao.NewShipmentOrderDAO(db).Get(context.Background(), []dao.QueryForm{
		{Column: enum.ColShipmentOrder_trackNo, Operator: enum.QueryOperatorTypeEqual, Value: trackNo},
	}, []dao.OrderByForm{
		{Column: string(enum.ColShipmentOrder_id), IsDesc: true},
	})
	if err != nil {
		return nil, fmt.Errorf("get shipment order by track no: %w", err)
	}
	return order, nil
}

func shipmentOrderRatingAmt(order *dao.ShipmentOrderDO) (float64, bool) {
	if order == nil || order.QuotationAmt == nil || *order.QuotationAmt <= 0 {
		return 0, false
	}
	return *order.QuotationAmt, true
}

// cost is nil when the order has no stored rating; the freight cell is flagged for manual review.
// Carrier rating already includes fuel and PSS, so both are written as 0.
func setPercentageFreightToExcel(excel *excelize.File, page string, startRowNo int, isUPSShipment bool, cost *float64) {
	freightCell := fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFreightCostRow)
	if cost == nil {
		excel.SetCellFormula(page, freightCell, "=1/0")
	} else {
		excel.SetCellFloat(page, freightCell, *cost, 2, 64)
	}
	fuelLabel := "Fuel Surcharge"
	if isUPSShipment {
		fuelLabel = "燃油附加費"
	}
	excel.SetCellValue(page, fmt.Sprintf("%s%d", ExcelShipmentFuelHeaderColumn, startRowNo+ExcelShipmentFuelCostRow), fuelLabel)
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentFuelValueColumn, startRowNo+ExcelShipmentFuelCostRow), 0, 4, 64)
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentFuelCostRow), 0, 2, 64)
	excel.SetCellFloat(page, fmt.Sprintf("%s%d", ExcelShipmentAmountValueColumn, startRowNo+ExcelShipmentPeakSeasonSurchargeRow), 0, 2, 64)
}

func GetFuelPercentage(t time.Time, fuelSurchargeList []dao.UPSFuelSurchargeDO) (surcharge float64) {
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

func roundBillableWeight(weight float64, isUPS bool) float64 {
	if weight <= 0 {
		return 0
	}
	if weight < 20.5 || (!isUPS && weight == 20.5) {
		return math.Ceil(weight*2) / 2
	}
	return math.Ceil(weight)
}

func calculateInvoiceWeight(shipment model.Shipment) float64 {
	return math.Max(shipment.BillableWeight, shipment.CustomerReportedWeight)
}

func getDeliveryType(shipment model.Shipment) string {
	if strings.EqualFold(shipment.DestinationCountryAlpha2, "HK") {
		return "import"
	}
	return "export"
}

func formatAdditionalChargeLabel(shipment model.Shipment, title string) string {
	trimmedTitle := strings.TrimSpace(title)
	if !strings.EqualFold(shipment.Vendor, "dhl") {
		return trimmedTitle
	}

	trimmedTitle = strings.TrimSpace(strings.TrimSuffix(trimmedTitle, ":"))
	if trimmedTitle == "" {
		return ""
	}
	return cases.Title(language.English).String(strings.ToLower(trimmedTitle)) + ":"
}

func formatServiceLabel(shipment model.Shipment, deliveryType, service string) string {
	trimmedService := strings.TrimSpace(service)
	if trimmedService == "" {
		return ""
	}

	if strings.EqualFold(shipment.Vendor, "dhl") {
		serviceFields := strings.Fields(trimmedService)
		if len(serviceFields) > 0 && strings.EqualFold(serviceFields[0], "dhl") {
			serviceFields = serviceFields[1:]
		}
		if len(serviceFields) > 0 {
			firstWord := cases.Title(language.English).String(strings.ToLower(serviceFields[0]))
			trimmedService = "DHL" + firstWord
		}
	} else if strings.EqualFold(shipment.Vendor, "fedex") {
		trimmedService = shortenFedExServiceLabel(trimmedService)
	}
	return fmt.Sprintf("%s - %s", cases.Title(language.English).String(deliveryType), trimmedService)
}

func shortenFedExServiceLabel(service string) string {
	switch strings.ToLower(strings.TrimSpace(service)) {
	case "fedex international priority":
		return "Fedex IP"
	case "fedex international economy":
		return "Fedex IE"
	default:
		return strings.TrimSpace(service)
	}
}

func sanitizeFileNameToken(input string) string {
	value := strings.TrimSpace(input)
	if value == "" {
		return "account"
	}

	var builder strings.Builder
	for _, char := range value {
		if unicode.IsLetter(char) || unicode.IsDigit(char) || char == '-' || char == '_' || char == '.' {
			builder.WriteRune(char)
		} else {
			builder.WriteRune('_')
		}
	}

	sanitized := strings.Trim(builder.String(), "._-")
	if sanitized == "" {
		return "account"
	}
	return sanitized
}
