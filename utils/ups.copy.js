import { countries } from "countries-list";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";

export default {
  coverUpsCredentialDetails,
}

async function coverUpsCredentialDetails(base64, order) {
  if (!order?.additional?.is_credential_address_used) {
    // no need to cover
    return base64
  }

  const bytes = await fetch(`data:application/pdf;base64,${base64}`).then((res) => res.arrayBuffer());

  // Load the PDF document
  const pdfDoc = await PDFDocument.load(bytes);
  const pages = pdfDoc.getPages();
  const page = pages[0];
  const { width, height } = page.getSize();

  // Load font
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const lineHeight = 7;

  // Check order properties
  const isExport = order.shipper_country_a2.toUpperCase() == "HK"

  if (isExport) {
    const fromAddressLine = [order.shipper_addr, order.shipper_addr_2, order.shipper_street].filter(line => !!line)

    // Fill white
    page.drawRectangle({ x: 17.2, y: 456, width: 130, height: 79, color: rgb(1, 1, 1) });

    // Modify ship from
    page.drawText("Contact:", { x: 17, y: height - 73, size: 6, font: fontBold });
    page.drawText(order.shipper_name, { x: 43.5, y: height - 73, size: 6 });
    page.drawText(order.shipper_company_name, { x: 17, y: height - 82.5, size: 6 });
    page.drawText("Phone:", { x: 17, y: height - 92, size: 6, font: fontBold });
    page.drawText(`+${order.shipper_phone_country_code}-${order.shipper_phone_no}`, { x: 39, y: height - 92, size: 6 });
    if (fromAddressLine.length >= 1) page.drawText(fromAddressLine[0], { x: 17, y: height - 101.5, size: 6 });
    if (fromAddressLine.length >= 2) page.drawText(fromAddressLine[1], { x: 17, y: height - 101.5 - lineHeight, size: 6 });
    if (fromAddressLine.length >= 3) page.drawText(fromAddressLine[2], { x: 17, y: height - 101.5 - lineHeight * 2, size: 6 });
    const fromPostalCodeOrCity = order.shipper_postcode?.replaceAll("0", "") ? order.shipper_postcode : order.shipper_city
    page.drawText(fromPostalCodeOrCity, { x: 17, y: height - 101.5 - fromAddressLine.length * lineHeight, size: 6 });
    page.drawText(countries[order.shipper_country_a2]?.name, { x: 17, y: height - 101.5 - (fromAddressLine.length + 1) * lineHeight, size: 6, font: fontBold });
    page.drawText(order.shipper_country_a2, { x: 17, y: height - 101.5 - (fromAddressLine.length + 2) * lineHeight, size: 6, font: fontBold });
  } else {
    // Only cover export

    // const toAddressLine = [order.receiver_addr, order.receiver_addr_2, order.receiver_street].filter(line => !!line)

    // // Fill white
    // page.drawRectangle({ x: 17.2, y: 238.5, width: 130, height: 190, color: rgb(1, 1, 1) });

    // // Modify ship to
    // page.drawText("Contact:", { x: 17, y: height - 180.5, size: 6, font: fontBold });
    // page.drawText(order.receiver_name, { x: 43.5, y: height - 180.5, size: 6 });
    // page.drawText(order.receiver_company_name, { x: 17, y: height - 190, size: 6 });
    // page.drawText("Phone:", { x: 17, y: height - 199.5, size: 6, font: fontBold });
    // page.drawText(`+${order.receiver_phone_country_code}-${order.receiver_phone_no}`, { x: 39, y: height - 199.5, size: 6 });
    // if (toAddressLine.length >= 1) page.drawText(toAddressLine[0], { x: 17, y: height - 209, size: 6 });
    // if (toAddressLine.length >= 2) page.drawText(toAddressLine[1], { x: 17, y: height - 209 - lineHeight, size: 6 });
    // if (toAddressLine.length >= 3) page.drawText(toAddressLine[2], { x: 17, y: height - 209 - lineHeight * 2, size: 6 });
    // const toPostalCodeOrCity = order.receiver_postcode?.replaceAll("0", "") ? order.receiver_postcode : order.receiver_city
    // page.drawText(toPostalCodeOrCity, { x: 17, y: height - 209 - toAddressLine.length * lineHeight, size: 6 });
    // page.drawText(countries[order.receiver_country_a2]?.name, { x: 17, y: height - 209 - (toAddressLine.length + 1) * lineHeight, size: 6, font: fontBold });
    // page.drawText(order.receiver_country_a2, { x: 17, y: height - 209 - (toAddressLine.length + 2) * lineHeight, size: 6, font: fontBold });
  }

  // Serialize the modified PDF to bytes
  const serialized = await pdfDoc.save();

  // Convert the modified PDF bytes to Base64
  return Buffer.from(serialized).toString('base64')
}
