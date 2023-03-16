import React from 'react';
import { Page, Text, Image, Document, StyleSheet, PDFViewer } from '@react-pdf/renderer';
import countries from "countries-list";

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
  },
  from_country_code: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: 177,
    left: "21px",
  }
});

// Create Document Component
function UpsCopyPdf({ order, credential }) {
  const shipment = order?.vendor_req?.ShipmentRequest?.Shipment
  const shipFrom = shipment?.ShipFrom
  const fromAddress = shipFrom?.Address
  const fromAddressLine = fromAddress?.AddressLine
  const fromCountry = fromAddress.CountryCode === "HK" ? "HONG KONG SAR, CHINA" : countries.countries[fromAddress.CountryCode]?.name
  
  const fromTop = (3 - fromAddressLine.length) * 10

  console.log()

  return (
    <PDFViewer style={{
      height: "100vh",
      width: "100vw",
    }}>
      <Document>
        {shipment && credential ? <Page style={styles.body}>
          <Image src="/images/pdf-bg.png" style={styles.pageBackground} />

          <Text style={styles.from_acct_no}>{credential.account_no}</Text>
          <Text style={styles.from_contact_name}>{shipFrom.AttentionName}</Text>
          <Text style={styles.from_contact_name_below}>{shipFrom.AttentionName}</Text>
          <Text style={styles.from_phone}>{shipFrom.Phone.Number}</Text>
          

          {fromAddressLine.length >= 1 ? <Text style={styles.from_address_1}>{fromAddressLine[0]}</Text> : null}
          {fromAddressLine.length >= 2 ? <Text style={styles.from_address_2}>{fromAddressLine[1]}</Text> : null}
          {fromAddressLine.length >= 3 ? <Text style={styles.from_address_3}>{fromAddressLine[2]}</Text> : null}
          <Text style={{...styles.from_city, top: `${styles.from_city.top -= fromTop}px`}}>{fromAddress.City}</Text>
          <Text style={{...styles.from_country, top: `${styles.from_country.top -= fromTop}px`}}>{fromCountry}</Text>
          <Text style={{...styles.from_country_code, top: `${styles.from_country_code.top -= fromTop}px`}}>{fromAddress.CountryCode}</Text>
        </Page> : null}
      </Document>
    </PDFViewer>
  )
};

export default UpsCopyPdf;