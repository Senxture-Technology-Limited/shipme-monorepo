import { countries } from "countries-list";
import { PDFDocument, PDFFont, rgb, StandardFonts } from "pdf-lib";
import BigNumber from 'bignumber.js';
import moment from "moment";
import measureUnitSvc from "../../api/svc/services/measure-unit-svc";
import uploader from "../../helpers/uploader";

export default {
  generateCommercialInvoice,
}

async function generateCommercialInvoice(order) {
  const isMetric = await measureUnitSvc.isMetric(order.shipper_country_a2)
  let weightUnit = "KGS"
  if (!isMetric) {
    weightUnit = "LBS"
  }

  /* Write PDF */
  const pdfDoc = await PDFDocument.create();
  var page = pdfDoc.addPage([400, 600]);
  const { width, height } = page.getSize();
  const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontContent = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontFooter = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const fontSizeTitle = 7
  const fontSizeContent = 6
  const fontLineContent = fontSizeContent + 3
  const fontLineTitle = fontSizeTitle + 3

  // draw header
  page.drawText("Invoice", { x: 175, y: height - 25, size: 16, font: fontBold });
  page.drawText("Page 1", { x: 367, y: height - 25, size: 6, font: fontBold });

  // Draw the box
  const boxBorderWidth = 0.2;
  const boxBorderColor = rgb(0, 0, 0);

  // Left Box (From)
  page.drawRectangle({
    x: 15, y: height - 40, width: 184, height: 10,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });
  page.drawText("FROM", { x: 17, y: height - 37, size: 7, font: fontBold });
  page.drawText("Tax ID/EIN/VAT No.:", { x: 17, y: height - 40 - fontSizeContent * 1, size: fontSizeContent, font: fontBold })
  page.drawText("Contact Name:", { x: 17, y: height - 38 - fontLineContent * 3, size: fontSizeContent, font: fontBold })
  page.drawText(order.shipper_name, { x: 59, y: height - 38 - fontLineContent * 3, size: fontSizeContent, font: fontContent })
  page.drawText(order.shipper_company_name, { x: 17, y: height - 38 - fontLineContent * 4, size: fontSizeContent, font: fontContent })
  page.drawText(order.shipper_addr, { x: 17, y: height - 38 - fontLineContent * 5, size: fontSizeContent, font: fontContent })
  page.drawText(order.shipper_addr_2 || "", { x: 17, y: height - 38 - fontLineContent * 6, size: fontSizeContent, font: fontContent })
  page.drawText(order.shipper_street || "", { x: 17, y: height - 38 - fontLineContent * 7, size: fontSizeContent, font: fontContent })
  page.drawText(order.shipper_city + " " + order.shipper_postcode, { x: 17, y: height - 38 - fontLineContent * 8, size: fontSizeContent, font: fontContent })
  let fromCountry = countries[order.shipper_country_a2?.toUpperCase()?.trim()]?.name || order.shipper_country_a2
  page.drawText(fromCountry, { x: 17, y: height - 38 - fontLineContent * 11, size: fontSizeContent, font: fontContent })
  page.drawText("Phone:", { x: 17, y: height - 38 - fontLineContent * 12, size: fontSizeContent, font: fontBold })
  page.drawText(order.shipper_phone_no, { x: 37, y: height - 38 - fontLineContent * 12, size: fontSizeContent, font: fontContent })
  page.drawRectangle({
    x: 15, y: height - 155, width: 184, height: 115,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });

  // Left Box Ship To
  page.drawRectangle({
    x: 15, y: height - 165, width: 184, height: 10,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });
  page.drawText("SHIP TO", { x: 17, y: height - 162, size: 7, font: fontBold });
  page.drawText("Tax ID/VAT No.:", { x: 17, y: height - 165 - fontSizeContent * 1, size: 6, font: fontBold });
  page.drawText(`${order.invoice?.vat || ""}`, { x: 61, y: height - 165 - fontSizeContent * 1, size: 6, font: fontContent })
  page.drawText("EORI No.:", { x: 17, y: height - 163 - fontLineContent * 2, size: 6, font: fontBold });
  page.drawText(`${order.invoice?.eori || ""}`, { x: 45, y: height - 163 - fontLineContent * 2, size: 6, font: fontContent })
  page.drawText("Contact Name:", { x: 17, y: height - 163 - fontLineContent * 3, size: 6, font: fontBold });
  page.drawText(order.receiver_name, { x: 59, y: height - 163 - fontLineContent * 3, size: 6, font: fontContent })
  page.drawText(order.receiver_company_name, { x: 17, y: height - 163 - fontLineContent * 4, size: 6, font: fontContent })
  page.drawText(order.receiver_addr, { x: 17, y: height - 163 - fontLineContent * 5, size: 6, font: fontContent })
  page.drawText(order.receiver_addr_2 || "", { x: 17, y: height - 163 - fontLineContent * 6, size: 6, font: fontContent })
  page.drawText(order.receiver_street || "", { x: 17, y: height - 163 - fontLineContent * 7, size: 6, font: fontContent })
  page.drawText(order.receiver_city + " " + order.receiver_postcode, { x: 17, y: height - 163 - fontLineContent * 8, size: 6, font: fontContent })
  let toCountry = countries[order.receiver_country_a2?.toUpperCase()?.trim()]?.name || order.receiver_country_a2
  page.drawText(toCountry, { x: 17, y: height - 163 - fontLineContent * 11, size: 6, font: fontContent })
  page.drawText("Phone:", { x: 17, y: height - 163 - fontLineContent * 12, size: 6, font: fontBold });
  page.drawText(order.receiver_phone_no, { x: 37, y: height - 163 - fontLineContent * 12, size: 6, font: fontContent })
  page.drawRectangle({
    x: 15, y: height - 280, width: 184, height: 115,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });

  // Right Top Box
  page.drawRectangle({
    x: 202, y: height - 40, width: 184, height: 10,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });
  page.drawText("Date:", { x: 204, y: height - 40 - fontSizeContent * 1, size: fontSizeContent, font: fontBold })
  page.drawText(`${moment().format("DD/MMM/YYYY")}`, { x: 220, y: height - 40 - fontSizeContent * 1, size: fontSizeContent, font: fontContent })
  page.drawText("Invoice No.:", { x: 204, y: height - 36 - fontLineContent * 2, size: fontSizeContent, font: fontBold })
  page.drawText(`${order.invoice?.invoice_number || moment().unix().toString(36).toUpperCase()}`, { x: 236, y: height - 36 - fontLineContent * 2, size: fontSizeContent, font: fontContent })
  page.drawText("PO No:", { x: 204, y: height - 36 - fontLineContent * 3, size: fontSizeContent, font: fontBold })
  page.drawText("Terms of Sale (Incoterm):", { x: 204, y: height - 36 - fontLineContent * 4, size: fontSizeContent, font: fontBold })
  page.drawText("Reason for Export:", { x: 204, y: height - 36 - fontLineContent * 5, size: fontSizeContent, font: fontBold })
  page.drawText(`${order.invoice?.export_reason}`, { x: 256, y: height - 36 - fontLineContent * 5, size: fontSizeContent, font: fontContent })
  page.drawRectangle({
    x: 202, y: height - 155, width: 184, height: 115,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });

  // Right Box Sold To
  page.drawRectangle({
    x: 202, y: height - 165, width: 184, height: 10,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });
  page.drawText("SOLD TO INFORMATION", { x: 204, y: height - 162, size: 7, font: fontBold });
  page.drawText("Tax ID/VAT No.:", { x: 204, y: height - 165 - fontSizeContent * 1, size: fontSizeContent, font: fontBold });
  page.drawText(`${order.invoice?.vat || ""}`, { x: 250, y: height - 165 - fontSizeContent * 1, size: 6, font: fontContent })
  page.drawText("Contact Name:", { x: 204, y: height - 162 - fontLineContent * 2, size: fontSizeContent, font: fontBold });
  page.drawText(order.receiver_name, { x: 246, y: height - 162 - fontLineContent * 2, size: fontSizeContent, font: fontContent })
  page.drawText(order.receiver_company_name, { x: 204, y: height - 162 - fontLineContent * 3, size: fontSizeContent, font: fontContent })
  page.drawText(order.receiver_addr, { x: 204, y: height - 162 - fontLineContent * 4, size: fontSizeContent, font: fontContent })
  page.drawText(order.receiver_addr_2 || "", { x: 204, y: height - 162 - fontLineContent * 5, size: fontSizeContent, font: fontContent })
  page.drawText(order.receiver_street || "", { x: 204, y: height - 162 - fontLineContent * 6, size: fontSizeContent, font: fontContent })
  page.drawText(order.receiver_city + " " + order.receiver_postcode, { x: 204, y: height - 162 - fontLineContent * 7, size: fontSizeContent, font: fontContent })
  page.drawText(toCountry, { x: 204, y: height - 162 - fontLineContent * 10, size: fontSizeContent, font: fontContent })
  page.drawText("Phone:", { x: 204, y: height - 162 - fontLineContent * 11, size: fontSizeContent, font: fontBold });
  page.drawText(order.receiver_phone_no, { x: 224, y: height - 162 - fontLineContent * 11, size: fontSizeContent, font: fontContent })
  page.drawRectangle({
    x: 202, y: height - 280, width: 184, height: 115,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });

  // Packages
  page.drawRectangle({
    x: 15, y: height - 295, width: 371, height: 12,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });
  page.drawText("Units", { x: 20, y: height - 291, size: 6, font: fontBold });
  page.drawText("U/M", { x: 52, y: height - 291, size: 6, font: fontBold });
  page.drawText("Description of Goods/Part No.", { x: 75, y: height - 291, size: 6, font: fontBold });
  page.drawText("Harm. Code", { x: 175, y: height - 291, size: 6, font: fontBold });
  page.drawText("C/T/O", { x: 230, y: height - 291, size: 6, font: fontBold });
  page.drawText("Unit Value", { x: 272, y: height - 291, size: 6, font: fontBold });
  page.drawText("Total Value", { x: 312, y: height - 291, size: 6, font: fontBold });
  page.drawText("Taxes Paid", { x: 355, y: height - 291, size: 6, font: fontBold });
  let line = 295
  let pageNo = 1
  let total = new BigNumber(0)
  const descMaxWidth = 95
  for (const product of order.invoice?.products || []) {
    total = total.plus(new BigNumber(product.unit_value * product.no_of_unit))

    const descLines = wrapText(`${product.desc}`, fontContent, fontSizeContent, descMaxWidth)
    const boxHeight = 11 + descLines.length * fontLineContent

    if (line + boxHeight > 585) {
      const { page: newPage, pageNo: newPageNo, line: newLine } = await addNewPage(pdfDoc, pageNo + 1)
      page = newPage
      pageNo = newPageNo
      line = newLine

      line += 17
      page.drawRectangle({
        x: 15, y: height - line, width: 371, height: 12,
        borderWidth: boxBorderWidth, borderColor: boxBorderColor,
      });
      page.drawText("Units", { x: 20, y: height - line + 4, size: 6, font: fontBold });
      page.drawText("U/M", { x: 52, y: height - line + 4, size: 6, font: fontBold });
      page.drawText("Description of Goods/Part No.", { x: 75, y: height - line + 4, size: 6, font: fontBold });
      page.drawText("Harm. Code", { x: 175, y: height - line + 4, size: 6, font: fontBold });
      page.drawText("C/T/O", { x: 230, y: height - line + 4, size: 6, font: fontBold });
      page.drawText("Unit Value", { x: 272, y: height - line + 4, size: 6, font: fontBold });
      page.drawText("Total Value", { x: 312, y: height - line + 4, size: 6, font: fontBold });
      page.drawText("Taxes Paid", { x: 355, y: height - line + 4, size: 6, font: fontBold });
    }

    page.drawRectangle({
      x: 15, y: height - line - boxHeight, width: 371, height: boxHeight,
      borderWidth: boxBorderWidth, borderColor: boxBorderColor,
    });

    const h = height - line - 7
    page.drawText(`${product.no_of_unit}`, { x: 35, y: h, size: fontSizeContent, font: fontContent });
    page.drawText(`${product.unit_measurement}`, { x: 52, y: h, size: fontSizeContent, font: fontContent });
    descLines.forEach((descLine, i) => {
      page.drawText(descLine, { x: 75, y: h - i * fontLineContent, size: fontSizeContent, font: fontContent });
    });
    page.drawText(`${product.hs_code || ""}`, { x: 175, y: h, size: fontSizeContent, font: fontContent });
    page.drawText(`${product.origin_country_a2}`, { x: 230, y: h, size: fontSizeContent, font: fontContent });
    page.drawText(`${new BigNumber(product.unit_value).toFixed(2)}`, { x: 272, y: h, size: fontSizeContent, font: fontContent });
    page.drawText(`${new BigNumber(product.unit_value).times(new BigNumber(product.no_of_unit)).toFixed(2)}`, { x: 312, y: h, size: fontSizeContent, font: fontContent });

    line += boxHeight
  }
  if (line > 435) {
    const { page: newPage, pageNo: newPageNo, line: newLine } = await addNewPage(pdfDoc, pageNo + 1)
    page = newPage
    pageNo = newPageNo
    line = newLine
  }

  if (pageNo == 1) {
    line = 455
  }

  // Page Bottom
  line += 5
  page.drawLine({ start: { x: 15, y: height - line }, end: { x: 385, y: height - line }, thickness: boxBorderWidth, color: boxBorderColor })
  line += 7
  page.drawText(`Additional Comments:`, { x: 17, y: height - line, size: fontSizeTitle, font: fontBold });

  page.drawRectangle({
    x: 15, y: height - line - 108, width: 184, height: 100,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });
  page.drawText(`Declaration Statement:`, { x: 17, y: height - line - 16, size: fontSizeTitle, font: fontBold });
  page.drawText(`Shipper:`, { x: 17, y: height - line - 106, size: fontSizeTitle, font: fontBold });
  page.drawText(`Date`, { x: 130, y: height - line - 106, size: fontSizeTitle, font: fontBold });

  line += 10
  page.drawRectangle({
    x: 202, y: height - line - 97, width: 184, height: 100,
    borderWidth: boxBorderWidth, borderColor: boxBorderColor,
  });
  page.drawText(`Invoice Line Total:`, { x: 240, y: height - line - (fontSizeTitle * 1), size: fontSizeTitle, font: fontBold });
  page.drawText(`${total.toFixed(2)}`, { x: 300, y: height - line - (fontSizeTitle * 1), size: fontSizeContent, font: fontContent });
  page.drawText(`Discount/Rebate:`, { x: 245, y: height - line - (fontLineTitle * 2) + 3, size: fontSizeTitle, font: fontBold });
  page.drawText(`0.00`, { x: 300, y: height - line - (fontLineTitle * 2) + 3, size: fontSizeContent, font: fontContent });
  page.drawText(`Invoice Sub-Total:`, { x: 242, y: height - line - (fontLineTitle * 3) + 3, size: fontSizeTitle, font: fontBold });
  page.drawText(`${total.toFixed(2)}`, { x: 300, y: height - line - (fontLineTitle * 3) + 3, size: fontSizeContent, font: fontContent });
  page.drawText(`Freight:`, { x: 273, y: height - line - (fontLineTitle * 4) + 3, size: fontSizeTitle, font: fontBold });
  page.drawText(`0.00`, { x: 300, y: height - line - (fontLineTitle * 4) + 3, size: fontSizeContent, font: fontContent });
  page.drawText(`Insurance:`, { x: 265, y: height - line - (fontLineTitle * 5) + 3, size: fontSizeTitle, font: fontBold });
  page.drawText(`0.00`, { x: 300, y: height - line - (fontLineTitle * 5) + 3, size: fontSizeContent, font: fontContent });
  page.drawText(`Other:`, { x: 277, y: height - line - (fontLineTitle * 6) + 3, size: fontSizeTitle, font: fontBold });
  page.drawText(`0.00`, { x: 300, y: height - line - (fontLineTitle * 6) + 3, size: fontSizeContent, font: fontContent });
  page.drawText(`Total Invoice Amount:`, { x: 229, y: height - line - (fontLineTitle * 7) + 3, size: fontSizeTitle, font: fontBold });
  page.drawText(`${total.toFixed(2)}`, { x: 300, y: height - line - (fontLineTitle * 7) + 3, size: fontSizeContent, font: fontContent });

  let quantity = new BigNumber(0)
  let weight = new BigNumber(0)
  order?.packages?.forEach((pkg) => {
    for (let i = 0; i < pkg.quantity; i++) {
      quantity = quantity.plus(1)
      weight = weight.plus(pkg.weight)
    }
  })

  page.drawLine({ start: { x: 202, y: height - line - (fontLineTitle * 7) }, end: { x: 386, y: height - line - (fontLineTitle * 7) }, thickness: boxBorderWidth, color: boxBorderColor })
  page.drawText(`Total Number of Packages:`, { x: 215, y: height - line - (fontLineTitle * 8), size: fontSizeTitle, font: fontBold });
  page.drawText(`${quantity.toFixed(2)}`, { x: 300, y: height - line - (fontLineTitle * 8), size: fontSizeContent, font: fontContent });
  page.drawText(`Currency:`, { x: 325, y: height - line - (fontLineTitle * 8), size: fontSizeTitle, font: fontBold });
  page.drawText(`${order.invoice?.ccy}`, { x: 360, y: height - line - (fontLineTitle * 8), size: fontSizeContent, font: fontContent });
  page.drawText(`Total Weight:`, { x: 255, y: height - line - (fontLineTitle * 9), size: fontSizeTitle, font: fontBold });
  page.drawText(`${weight.toFixed(2)} KGS`, { x: 300, y: height - line - (fontLineTitle * 9), size: fontSizeContent, font: fontContent });

  // US exclaimer
  if (order?.shipper_country_a2 == "US") {
    page.drawText("These items are controlled by the U.S. Government and authorized for export only to the country of ultimate destination for use by the ultimate consignee", { x: 15, y: height - line - (fontLineTitle * 10.5), size: 6, font: fontFooter });
    page.drawText("or end-user(s) herein identified. They may not be resold, transferred, or otherwise disposed of, to any other country or to any person other than the", { x: 15, y: height - line - (fontLineTitle * 11), size: 6, font: fontFooter });
    page.drawText("authorized ultimate consignee or end-user(s), either in their original form or after being incorporated into other items, without first obtaining approval", { x: 15, y: height - line - (fontLineTitle * 11.5), size: 6, font: fontFooter });
    page.drawText("from the U.S. government or as otherwise authorized by U.S. law and regulations.", { x: 15, y: height - line - (fontLineTitle * 12), size: 6, font: fontFooter });
  }

  // Save PDF
  const pdfBytes = await pdfDoc.save();
  const pdfBase64 = Buffer.from(pdfBytes).toString('base64');

  return await uploader.uploadBase64Txt(pdfBase64)
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number) {
  const lines: string[] = []
  let currentLine = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = currentLine ? `${currentLine} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      currentLine = candidate
      continue
    }
    if (currentLine) lines.push(currentLine)
    currentLine = ''
    for (const char of word) {
      if (currentLine && font.widthOfTextAtSize(currentLine + char, size) > maxWidth) {
        lines.push(currentLine)
        currentLine = ''
      }
      currentLine += char
    }
  }
  if (currentLine || lines.length == 0) lines.push(currentLine)
  return lines
}

async function addNewPage(pdfDoc: PDFDocument, pageNo: number) {
  const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fontContent = await pdfDoc.embedFont(StandardFonts.Helvetica);

  var page = pdfDoc.addPage([400, 600]);
  const { width, height } = page.getSize();
  var line = 25

  // draw header
  page.drawText("Invoice", { x: 175, y: height - line, size: 16, font: fontBold });
  page.drawText(`Page ${pageNo}`, { x: 367, y: height - line, size: 6, font: fontBold });

  return { page, pageNo, line }
} 