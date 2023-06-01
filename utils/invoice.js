import moment from "moment";

export default {
  mergeInvoiceMap,
  parseRecordListToInvoiceMap,
  generateExcelInvoice,
};

function mergeInvoiceMap(a, b) {
  let merged = { ...a }
  Object.entries(b).forEach(([shipmeAcctNo, invoice]) => {
    let mergingInvoice = merged[shipmeAcctNo]
    if (!mergingInvoice) {
      merged[shipmeAcctNo] = { ...invoice }
      return
    }

    mergingInvoice.shipmentMap = { ...mergingInvoice.shipmentMap, ...invoice.shipmentMap }
    merged[shipmeAcctNo] = mergingInvoice
  })

  return merged
}

function parseRecordListToInvoiceMap(recordList, invoiceMap) {
  recordList.forEach((record) => {
    // skip INF record
    let chargedType = record.chargedType?.trim()?.toUpperCase()
    if (chargedType == "INF") return

    // get shipme account number
    let [shipmeAcctNo, _] = record.ref?.replaceAll(" ", "")?.split("-")
    let invoice = invoiceMap[shipmeAcctNo] || {
      shipmeAcctNo: shipmeAcctNo,
      shipmentMap: {},
    }

    // get shipment number
    let shipmentNumber = record.shipmentNo?.trim()
    let shipment = invoice.shipmentMap[shipmentNumber] || {
      shipmentNumber: shipmentNumber,
      shipperAcctNo: record.shipperAcctNo?.trim(),
      currency: record.currency?.trim(),
      zone: record.zone?.trim(),
      billableWeight: record.billableWeight?.trim(),
      destinationCountryAlpha2: record.destination?.trim()?.toUpperCase(),
      chargeList: [],
    }

    if (!shipment.shipperAcctNo) shipment.shipperAcctNo = record.shipperAcctNo?.trim()
    if (!shipment.currency) shipment.currency = record.currency?.trim()
    if (!shipment.zone) shipment.zone = record.zone?.trim()
    if (!shipment.billableWeight) shipment.billableWeight = record.billableWeight?.trim()
    if (!shipment.destinationCountryAlpha2) shipment.destinationCountryAlpha2 = record.destination?.trim()?.toUpperCase()
    if (!shipment.shipDate && record.shipDate) shipment.shipDate = moment(record.shipDate?.trim(), "YYYY-MM-DD")

    let amount = parseFloat(record.basicTierDiscount)
    if (amount <= 0) amount = parseFloat(record.netCharges)

    shipment.chargeList.push({
      title: record.chargedTitle?.trim(),
      type: chargedType,
      amount: amount,
    })

    invoice.shipmentMap[shipmentNumber] = shipment;
    invoiceMap[shipmeAcctNo] = invoice;
  })

  return invoiceMap;
}

function generateExcelInvoice(invoiceMap) {
  console.log(invoiceMap)
}