import moment from 'moment-timezone';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();
import { userService } from '../services/user.service';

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

    mergingInvoice.shipmeAcctNo = shipmeAcctNo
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
    let [shipmeAcctNo, weight] = record.ref?.replaceAll(" ", "")?.split("-") || ["", ""]
    weight = isNaN(weight) ? 0 : parseFloat(weight)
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
      actualWeight: parseFloat(record.actualWeight?.trim()),
      billableWeight: parseFloat(record.billableWeight?.trim()),
      customerReportedWeight: weight,
      destinationCountryAlpha2: record.destination?.trim()?.toUpperCase(),
      chargeList: [],
    }

    if (!shipment.shipperAcctNo) shipment.shipperAcctNo = record.shipperAcctNo?.trim()
    if (!shipment.currency) shipment.currency = record.currency?.trim()
    if (!shipment.zone || shipment.zone <= 0) shipment.zone = record.zone?.trim()
    if (!shipment.actualWeight || shipment.actualWeight <= 0) shipment.actualWeight = parseFloat(record.actualWeight?.trim())
    if (!shipment.billableWeight || shipment.billableWeight <= 0) shipment.billableWeight = parseFloat(record.billableWeight?.trim())
    if (!shipment.destinationCountryAlpha2) shipment.destinationCountryAlpha2 = record.destination?.trim()?.toUpperCase()
    if (!shipment.fromCountryAlpha2) shipment.fromCountryAlpha2 = record.from?.trim()?.toUpperCase()
    if (!shipment.shipDate && record.shipDate) {
      let format = record.shipDate?.includes('/') ? "DD/MM/YYYY" : "YYYY-MM-DD"
      shipment.shipDate = moment.tz(record.shipDate?.trim(), format, 'Asia/Hong_Kong')
      shipment.shipDateUnixDay = shipment.shipDate.valueOf() / 1000;
    }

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

async function generateExcelInvoice({
  overrideShipmeAcct, peakSeasonDiscountPercentage,
  invoiceMap, customerMap,
}) {
  const jwt = userService.getJwt('admin');

  let url = publicRuntimeConfig.goApiUrl + '/user/v1/invoice/generate'
  const response = await fetch(url, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${jwt}`,
    },
    responseType: 'arraybuffer',
    body: JSON.stringify({
      invoiceMap: invoiceMap,
      customerMap: customerMap,
      peakSeasonDiscountPercentage: peakSeasonDiscountPercentage,
      overrideShipmeAcct: overrideShipmeAcct,
    })
  });
  if (response.status != 200) {
    throw new Error('API returned: ' + response.status);
  }

  const zipBytes = await response.arrayBuffer();

  // Create a Blob from the byte array
  const blob = new Blob([zipBytes], { type: 'application/zip' });

  // Create a download link element
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `shipme-invoice-${moment().format("YYYYMMDD")}.zip`;

  // Append the link to the document body
  document.body.appendChild(link);

  // Simulate a click on the link to trigger the download
  link.click();

  // Clean up by removing the link
  document.body.removeChild(link);
}