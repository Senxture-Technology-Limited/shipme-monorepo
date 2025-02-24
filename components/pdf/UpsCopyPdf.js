import React from 'react';
import { Page, Text, Image, Document, StyleSheet, PDFViewer } from '@react-pdf/renderer';
import countries from "countries-list";
const BigNumber = require('bignumber.js');
import { rateService } from "../../services/rate.service";
import moment from "moment";
var JsBarcode = require('jsbarcode');

// Create styles

const styles = StyleSheet.create({
  pageBackground: {
    textAlign: 'center',
    position: 'absolute',
    display: 'block',
    top: "10px",
    left: "10px",
    minWidth: '95%',
    minHeight: '95%',
    height: '95%',
    width: '95%',
  },

  service: {
    position: 'absolute',
    display: 'block',
    fontSize: 10,
    fontWeight: 'bold',
    top: "57px",
    left: "229px",
    fontFamily: "Helvetica-Bold",
  },
  p: {
    position: 'absolute',
    display: 'block',
    fontSize: 14,
    fontWeight: 'bold',
    top: "57px",
    left: "359px",
    fontFamily: "Helvetica-Bold",
  },

  from_acct_no: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "56px",
    left: "112px",
  },
  from_contact_name: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "83px",
    left: "57px",
  },
  from_contact_name_below: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "96px",
    left: "21px",
  },
  from_phone: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "109px",
    left: "52px",
  },
  from_address_1: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "127px",
    left: "21px",
  },
  from_address_2: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "137px",
    left: "21px",
  },
  from_address_3: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "147px",
    left: "21px",
  },
  from_city: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 157,
    left: "21px",
  },
  from_country: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 167,
    left: "21px",
    fontFamily: "Helvetica-Bold",
  },
  from_country_code: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 177,
    left: "21px",
    fontFamily: "Helvetica-Bold",
  },


  to_acct_no: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "205px",
    left: "112px",
  },
  to_contact_name: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "232px",
    left: "57px",
  },
  to_contact_name_below: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "245px",
    left: "21px",
  },
  to_phone: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "259px",
    left: "52px",
  },
  to_address_1: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "277px",
    left: "21px",
  },
  to_address_2: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "287px",
    left: "21px",
  },
  to_address_3: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "297px",
    left: "21px",
  },
  to_city: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 307,
    left: "21px",
  },
  to_country: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 317,
    left: "21px",
    fontFamily: "Helvetica-Bold",
  },
  to_country_code: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 327,
    left: "21px",
    fontFamily: "Helvetica-Bold",
  },

  packages: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "95px",
    left: "299px",
  },
  lg_packages: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "110px",
    left: "299px",
  },
  actual_weight: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "124px",
    left: "295px",
  },
  billable_weight: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "138px",
    left: "295px",
  },

  good_desc: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "181px",
    left: "230px",
  },
  residential: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "260px",
    left: "280px",
  },
  shipper_ref_no: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "272px",
    left: "280px",
  },
  shipper_ref_no_2: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "292px",
    left: "280px",
  },

  track_no: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "62px",
    left: "395px",
  },
  shipment_no: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "96px",
    left: "395px",
  },
  collection_date: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "62px",
    left: "395px",
  },

  special_instruction: {
    position: 'absolute',
    display: 'block',
    fontSize: 8,
    top: 129,
    left: "392px",
  },
  payment_of_charges: {
    position: 'absolute',
    display: 'block',
    fontSize: 7,
    top: 279,
    left: "392px",
  },

  tracking_numbers: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 539,
    left: "22px",
    width: '400px',
    maxWidth: '400px',
  },
  barcode: {
    textAlign: 'center',
    position: 'absolute',
    display: 'block',
    top: "510px",
    left: "373px",
    minWidth: '200px',
    minHeight: '80px',
    width: '200px',
    height: '80px',
  },
  collection_date: {
    position: 'absolute',
    display: 'block',
    fontSize: 8,
    top: 798,
    left: "81px",
  },
});

// Create Document Component
function UpsCopyPdf({ order }) {
  return (
    <PDFViewer style={{
      height: "100vh",
      width: "100vw",
    }}>
      {order ? <PdfContent order={order} /> : null}
    </PDFViewer>
  )
};

// TODO: OMG import shipper address should mark ship from
// Create Document Component
function PdfContent({ order }) {
  const vendorService = `${order.vendor};${order.service}`;
  const service = rateService.getServiceDisplayMap()[vendorService]?.toUpperCase();
  const serviceSymbol = rateService.getServiceUpsCopySymbolMap()[vendorService]?.toUpperCase();
  const billingWeight = order?.billing_weight

  const shipment = order?.vendor_req?.ShipmentRequest?.Shipment
  const shipperNumber = shipment?.Shipper?.ShipperNumber

  const shipFrom = shipment?.ShipFrom
  const fromAddress = shipFrom?.Address
  const fromAddressLine = fromAddress?.AddressLine
  const isFromHk = !["MM", "US", "LR"].includes(fromAddress.CountryCode.toUpperCase())

  const fromCountry = isFromHk ? "HONG KONG SAR, CHINA" : countries.countries[fromAddress.CountryCode]?.name
  const fromTop = (3 - fromAddressLine.length) * 10

  const shipTo = shipment?.ShipTo
  const toAddress = shipTo?.Address
  const toAddressLine = toAddress?.AddressLine
  const isToHk = toAddress.CountryCode === "HK"
  const toCountry = isToHk ? "HONG KONG SAR, CHINA" : countries.countries[toAddress.CountryCode]?.name
  const toTop = (3 - toAddressLine.length) * 10

  const results = order?.vendor_resp?.ShipmentResponse?.ShipmentResults
  const pkgResults = Array.isArray(results.PackageResults) ? results.PackageResults : [results.PackageResults]

  var isTrackingNumberMatch = false
  const trackingNumberList = pkgResults.map((pkg, i) => {
    if (pkg.TrackingNumber == results.ShipmentIdentificationNumber) {
      isTrackingNumberMatch = true
      return null
    }
    const index = isTrackingNumberMatch ? i : i + 1
    return `${index}.${pkg.TrackingNumber} `
  })

  const canvas = document.createElement('canvas');
  JsBarcode(canvas, results.ShipmentIdentificationNumber);
  const barcode = canvas.toDataURL();

  const collectionDate = moment(new Date()).format('DD/MMM/YYYY').toUpperCase()

  return (
    <Document>
      {shipment && barcode ? <Page style={styles.body}>
        <Image src="/images/pdf-bg.png" style={styles.pageBackground} />

        <Text style={styles.service}>{service}</Text>
        <Text style={styles.p}>{serviceSymbol}</Text>

        {isFromHk ? <Text style={styles.from_acct_no}>{shipperNumber}</Text> : null}
        <Text style={styles.from_contact_name}>{shipFrom.AttentionName}</Text>
        <Text style={styles.from_contact_name_below}>{shipFrom.Name}</Text>
        <Text style={styles.from_phone}>{shipFrom.Phone.Number}</Text>

        {fromAddressLine.length >= 1 ? <Text style={styles.from_address_1}>{fromAddressLine[0]}</Text> : null}
        {fromAddressLine.length >= 2 ? <Text style={styles.from_address_2}>{fromAddressLine[1]}</Text> : null}
        {fromAddressLine.length >= 3 ? <Text style={styles.from_address_3}>{fromAddressLine[2]}</Text> : null}
        <Text style={{ ...styles.from_city, top: `${styles.from_city.top -= fromTop}px` }}>{fromAddress.PostalCode?.replaceAll("0", "") ? fromAddress.PostalCode : fromAddress.City}</Text>
        <Text style={{ ...styles.from_country, top: `${styles.from_country.top -= fromTop}px` }}>{fromCountry}</Text>
        <Text style={{ ...styles.from_country_code, top: `${styles.from_country_code.top -= fromTop}px` }}>{fromAddress.CountryCode}</Text>


        {!isFromHk ? <Text style={styles.to_acct_no}>{shipperNumber}</Text> : null}
        <Text style={styles.to_contact_name}>{shipTo.AttentionName}</Text>
        <Text style={styles.to_contact_name_below}>{shipTo.Name}</Text>
        <Text style={styles.to_phone}>{shipTo.Phone.Number}</Text>

        {toAddressLine.length >= 1 ? <Text style={styles.to_address_1}>{toAddressLine[0]}</Text> : null}
        {toAddressLine.length >= 2 ? <Text style={styles.to_address_2}>{toAddressLine[1]}</Text> : null}
        {toAddressLine.length >= 3 ? <Text style={styles.to_address_3}>{toAddressLine[2]}</Text> : null}
        <Text style={{ ...styles.to_city, top: `${styles.to_city.top -= toTop}px` }}>{toAddress.PostalCode?.replaceAll("0", "") ? toAddress.PostalCode : toAddress.City}</Text>
        <Text style={{ ...styles.to_country, top: `${styles.to_country.top -= toTop}px` }}>{toCountry}</Text>
        <Text style={{ ...styles.to_country_code, top: `${styles.to_country_code.top -= toTop}px` }}>{toAddress.CountryCode}</Text>


        <Text style={styles.packages}>{shipment.Package.length}</Text>
        <Text style={styles.lg_packages}>{0}</Text> {/* TODO: lg packages */}
        <Text style={styles.actual_weight}>{shipment.Package.reduce((sum, pkg) => {
          return BigNumber.sum(sum, pkg.PackageWeight.Weight)
        }, new BigNumber(0)).toFixed(1)}</Text> {/* TODO: lg packages */}
        <Text style={styles.billable_weight}>{billingWeight.toFixed(1)}</Text> {/* TODO: lg packages */}

        <Text style={styles.good_desc}>{shipment.Description}</Text>
        <Text style={styles.residential}>No</Text>
        <Text style={styles.shipper_ref_no}>{(order.shipme_acct_no || "") + " - " + order.billing_weight}</Text>
        <Text style={styles.shipper_ref_no_2}>{order.shipper_ref_no}</Text>

        <Text style={styles.track_no}>{pkgResults[0].TrackingNumber}</Text>

        <Text style={styles.shipment_no}>{results.ShipmentIdentificationNumber}</Text>

        {getUpsCopyPdfSpecialInstruction({ order }).map(instruction => {
          return (<Text style={instruction.styles}>{instruction.text}</Text>)
        })}

        {getUpsCopyPdfPaymentOfCharges({ order }).map(charge => {
          return (<Text style={charge.styles}>{charge.text}</Text>)
        })}

        <Text style={styles.tracking_numbers}>{trackingNumberList}</Text>

        <Image src={barcode} style={styles.barcode} />

        <Text style={styles.collection_date}>{collectionDate}</Text>
      </Page> : null}
    </Document>
  )
};

function getUpsCopyPdfSpecialInstruction({ order }) {
  const space = 10
  let top = styles.special_instruction.top + space
  const specialInstructions = [
    { styles: { ...styles.special_instruction }, text: "[X] Package" }
  ]

  const shipment = order?.vendor_req?.ShipmentRequest?.Shipment
  const signatureType = shipment?.ShipmentServiceOptions?.DeliveryConfirmation?.DCISType
  if (signatureType && signatureType == "1") {
    specialInstructions.push({ styles: { ...styles.special_instruction, top: top }, text: "[X] Signature Required" })
    top += space
  } else if (signatureType && signatureType == "2") {
    specialInstructions.push({ styles: { ...styles.special_instruction, top: top }, text: "[X] Adult Signature Required" })
    top += space
  }

  if (!!order?.is_direct_delivery_only) {
    specialInstructions.push({ styles: { ...styles.special_instruction, top: top }, text: "[X] Direct Delivery Only" })
    top += space
  }

  return specialInstructions
}

function getUpsCopyPdfPaymentOfCharges({ order }) {
  const space = 10
  let top = styles.payment_of_charges.top += space
  const paymentOfCharges = []

  const shipment = order?.vendor_req?.ShipmentRequest?.Shipment
  const shipperNumber = shipment?.Shipper?.ShipperNumber
  const charges = shipment?.PaymentInformation?.ShipmentCharge || []
  let dutyAndTaxPaidByType = "Receiver"
  let dutyAndTaxPaidBy = ""
  let transportationPaidByType = "Shipper"
  let transportationPaidBy = shipperNumber
  for (let charge of charges) {
    if (charge.Type == "02") {
      if (charge.BillReceiver) {
        dutyAndTaxPaidByType = "Receiver"
        dutyAndTaxPaidBy = charge.BillReceiver.AccountNumber
      } else if (charge.BillThirdParty) {
        dutyAndTaxPaidByType = "Third Party"
        dutyAndTaxPaidBy = charge.BillThirdParty.AccountNumber
      } else {
        dutyAndTaxPaidByType = "Shipper"
        dutyAndTaxPaidBy = shipperNumber
      }
    } else if (charge.Type == "01") {
      if (charge.BillReceiver) {
        transportationPaidByType = "Receiver"
        transportationPaidBy = charge.BillReceiver.AccountNumber
      } else if (charge.BillThirdParty) {
        transportationPaidByType = "Third Party"
        transportationPaidBy = charge.BillThirdParty?.AccountNumber
      }
    }
  }

  const isFromHk = shipment?.ShipFrom?.Address?.CountryCode.toUpperCase() == "HK"
  paymentOfCharges.push({ styles: { ...styles.payment_of_charges, top: top }, text: `[X] Bill Transportation to ${transportationPaidByType}  ${transportationPaidBy}` })
  top += space

  paymentOfCharges.push({ styles: { ...styles.payment_of_charges, top: top }, text: "[X] Bill Duty and Tax to " + dutyAndTaxPaidByType + " " + dutyAndTaxPaidBy })
  top += space

  return paymentOfCharges
}

export default UpsCopyPdf;