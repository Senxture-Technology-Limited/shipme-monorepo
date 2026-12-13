import moment from 'moment-timezone';
import getConfig from 'next/config';
const { publicRuntimeConfig } = getConfig();
import { userService } from '../services/user.service';

export default {
  mergeInvoiceMap,
  parseUPSRecordListToInvoiceMap,
  parseDHLRecordListToInvoiceMap,
  parseFedExRecordListToInvoiceMap,
  parseRecordListToInvoiceMap,
  generateExcelInvoice,
};

const FEDEX_SERVICE_CODE_MAP = {
  IE: {
    name: "FedEx International Economy",
    code: "INTERNATIONAL_ECONOMY",
  },
  "2P": {
    name: "FedEx International Priority",
    code: "FEDEX_INTERNATIONAL_PRIORITY",
  },
  EC: {
    name: "FedEx International Connect Plus",
    code: "FEDEX_INTERNATIONAL_CONNECT_PLUS",
  },
  IEF: {
    name: "FedEx International Economy Freight",
    code: "INTERNATIONAL_ECONOMY_FREIGHT",
  },
  IPF: {
    name: "FedEx International Priority Freight",
    code: "INTERNATIONAL_PRIORITY_FREIGHT",
  },
}

const FEDEX_PACKAGE_TYPE_MAP = {
  ENV: "FEDEX_ENVELOPE",
  ENVELOPE: "FEDEX_ENVELOPE",
  FEDEX_ENVELOPE: "FEDEX_ENVELOPE",
  PAK: "FEDEX_PAK",
  FEDEX_PAK: "FEDEX_PAK",
}

function parseAmount(value) {
  const parsed = parseFloat(`${value || ""}`.replaceAll(",", "").trim());
  return Number.isFinite(parsed) ? parsed : 0;
}

function resolveFedExServiceName(serviceLabel) {
  const [serviceCodeLabel] = `${serviceLabel || ""}`.trim().split(/\s+/);
  const key = `${serviceCodeLabel || ""}`.toUpperCase();
  return FEDEX_SERVICE_CODE_MAP[key]?.name || serviceCodeLabel || `${serviceLabel || ""}`.trim();
}

function resolveFedExServiceCode(serviceLabel) {
  const [serviceCodeLabel, packageLabel] = `${serviceLabel || ""}`.trim().split(/\s+/);
  const key = `${serviceCodeLabel || ""}`.toUpperCase();
  const code = FEDEX_SERVICE_CODE_MAP[key]?.code || key;
  const packageType = FEDEX_PACKAGE_TYPE_MAP[`${packageLabel || ""}`.toUpperCase()];
  return [code, packageType];
}

function resolveFedExShipmentReference(record) {
  return [record.shipmentRef3, record.shipmentRef2, record.shipmentRef1]
    .map((reference) => `${reference || ""}`.replaceAll(" ", "").trim())
    .find((reference) => /^00A\d+(?:-|$)/i.test(reference)) || "";
}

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
  return parseUPSRecordListToInvoiceMap(recordList, invoiceMap);
}

function parseUPSRecordListToInvoiceMap(recordList, invoiceMap) {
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
    let shipmentNumber = record.shipmentNo?.trim() || record.trackingNo?.trim()
    let shipment = invoice.shipmentMap[shipmentNumber] || {
      shipmentNumber: shipmentNumber,
      shipperAcctNo: record.shipperAcctNo?.trim(),
      vendor: "ups",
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

function parseDHLRecordListToInvoiceMap(recordList, invoiceMap) {
  recordList.forEach((record) => {
    if (record.lineType?.trim()?.toUpperCase() !== "S") return;

    let [shipmeAcctNo, weight] = record.shipmentReference1?.replaceAll(" ", "")?.split("-") || ["", ""]
    shipmeAcctNo = shipmeAcctNo || "unassigned-dhl";
    weight = isNaN(weight) ? 0 : parseFloat(weight)

    let invoiceData = invoiceMap[shipmeAcctNo] || {
      shipmeAcctNo: shipmeAcctNo,
      shipmentMap: {},
    }

    let shipmentNumber = record.shipmentNo?.trim()
    if (!shipmentNumber) return;

    let shipment = invoiceData.shipmentMap[shipmentNumber] || {
      shipmentNumber: shipmentNumber,
      shipperAcctNo: record.billingAccount?.trim(),
      vendor: "dhl",
      currency: record.currency?.trim(),
      zone: "",
      serviceCode: record.product?.trim()?.toUpperCase(),
      actualWeight: parseAmount(record.weightKg),
      billableWeight: parseAmount(record.weightKg),
      customerReportedWeight: weight,
      destinationCountryAlpha2: record.destCountryCode?.trim()?.toUpperCase(),
      fromCountryAlpha2: record.originCountryCode?.trim()?.toUpperCase(),
      remarks: record.productName?.trim(),
      chargeList: [],
    }

    if (!shipment.shipDate && record.shipmentDate) {
      let format = record.shipmentDate?.includes('/') ? "DD/MM/YYYY" : "YYYYMMDD"
      if (record.shipmentDate?.includes('-')) format = "YYYYMMDD"
      shipment.shipDate = moment.tz(record.shipmentDate?.replaceAll("-", "")?.trim(), format, 'Asia/Hong_Kong')
      shipment.shipDateUnixDay = shipment.shipDate.valueOf() / 1000;
    }

    const pushCharge = (title, amount, type = "OTH") => {
      let cleanedTitle = `${title || ""}`.trim();
      if (!cleanedTitle && type !== "FRT") return;
      let parsed = parseAmount(amount);
      if (isNaN(parsed) || parsed === 0) return;
      shipment.chargeList.push({ title: cleanedTitle || "Weight Charge", type, amount: parsed });
    };

    pushCharge("Weight Charge", record.weightCharge, "FRT");
    pushCharge(record.otherCharge1Title?.trim(), record.otherCharge1Amount);
    pushCharge(record.otherCharge2Title?.trim(), record.otherCharge2Amount);
    pushCharge(record.discount1Title?.trim(), record.discount1Amount);
    pushCharge(record.discount2Title?.trim(), record.discount2Amount);
    pushCharge(record.discount3Title?.trim(), record.discount3Amount);

    for (let i = 1; i <= 9; i++) {
      pushCharge(record[`xc${i}Name`]?.trim(), record[`xc${i}Charge`]);
    }

    invoiceData.shipmentMap[shipmentNumber] = shipment;
    invoiceMap[shipmeAcctNo] = invoiceData;
  });

  return invoiceMap;
}

function parseFedExRecordListToInvoiceMap(recordList, invoiceMap) {
  recordList.forEach((record) => {
    // csvToJSON with explicit headers includes row 0, so skip localized header row explicitly.
    if (record.shipmentNo?.trim() === "空運提單號碼" || record.shipmentRef1?.trim() === "寄件人參考資料 3") return;

    let shipmentNumber = record.shipmentNo?.trim();
    if (!shipmentNumber) return;

    const shipmentReference = resolveFedExShipmentReference(record);
    let [shipmeAcctNo, weight] = shipmentReference.split("-")
    if (!shipmeAcctNo) return;
    weight = isNaN(weight) ? 0 : parseFloat(weight)
    const [serviceCode, packageType] = resolveFedExServiceCode(record.serviceLabel);

    let invoiceData = invoiceMap[shipmeAcctNo] || {
      shipmeAcctNo: shipmeAcctNo,
      shipmentMap: {},
    }

    let shipment = invoiceData.shipmentMap[shipmentNumber] || {
      shipmentNumber: shipmentNumber,
      shipperAcctNo: record.billingAcctNo?.trim(),
      vendor: "fedex",
      currency: record.currency?.trim(),
      zone: record.zoneCode?.trim(),
      serviceCode: serviceCode,
      packageType: packageType,
      actualWeight: parseAmount(record.actualWeight),
      billableWeight: parseAmount(record.ratedWeight),
      customerReportedWeight: weight,
      destinationCountryAlpha2: record.destinationCountry?.trim()?.toUpperCase(),
      fromCountryAlpha2: record.originCountry?.trim()?.toUpperCase(),
      remarks: resolveFedExServiceName(record.serviceLabel, record.serviceCode),
      chargeList: [],
    }

    if (!shipment.shipDate && record.shipDateRaw) {
      let parsedDate = `${record.shipDateRaw || ""}`.replaceAll("-", "").trim();
      shipment.shipDate = moment.tz(parsedDate, "YYYYMMDD", 'Asia/Hong_Kong')
      shipment.shipDateUnixDay = shipment.shipDate.valueOf() / 1000;
    }

    const pushCharge = (title, amount) => {
      let cleanedTitle = `${title || ""}`.trim();
      if (!cleanedTitle) return;
      let parsed = parseAmount(amount);
      if (isNaN(parsed) || parsed === 0) return;

      let lowerTitle = cleanedTitle.toLowerCase();
      let type = (lowerTitle.includes("freight") || lowerTitle.includes("transportation")) ? "FRT" : "OTH";
      shipment.chargeList.push({ title: cleanedTitle, type, amount: parsed });
    };

    for (let i = 1; i <= 50; i++) {
      pushCharge(record[`chargeLabel${i}`], record[`chargeAmount${i}`]);
    }

    invoiceData.shipmentMap[shipmentNumber] = shipment;
    invoiceMap[shipmeAcctNo] = invoiceData;
  });

  return invoiceMap;
}

async function generateExcelInvoice({
  overrideShipmeAcct, invoiceMap,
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