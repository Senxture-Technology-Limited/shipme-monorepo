import React from 'react';
import { Page, Text, Image, Document, StyleSheet, PDFViewer } from '@react-pdf/renderer';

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
  acct_no: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "56px",
    left: "112px",
  },
  contact_name: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "83px",
    left: "57px",
  },
  contact_name_below: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "96px",
    left: "21px",
  },
  phone: {
    position: 'absolute',
    display: 'block',
    fontSize: 9,
    top: "109px",
    left: "52px",
  },
});

// Create Document Component
function UpsCopyPdf({ order, credential }) {
  const shipment = order?.vendor_req?.ShipmentRequest?.Shipment

  return (
    <PDFViewer style={{
      height: "100vh",
      width: "100vw",
    }}>
      <Document>
        {shipment && credential ? <Page style={styles.body}>
          <Image src="/images/pdf-bg.png" style={styles.pageBackground} />

          <Text style={styles.acct_no}>{credential.account_no}</Text>
          <Text style={styles.contact_name}>{shipment.ShipFrom.AttentionName}</Text>
          <Text style={styles.contact_name_below}>{shipment.ShipFrom.AttentionName}</Text>
          <Text style={styles.phone}>{shipment.ShipFrom.Phone.Number}</Text>
        </Page> : null}
      </Document>
    </PDFViewer>
  )
};

export default UpsCopyPdf;