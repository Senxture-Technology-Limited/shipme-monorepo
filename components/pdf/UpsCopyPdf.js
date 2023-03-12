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
});

// Create Document Component
const UpsCopyPdf = () => (
  <PDFViewer style={{
    height: "100vh",
    width: "100vw",
  }}>
    <Document>
      <Page style={styles.body}>
        <Image src="/images/pdf-bg.png" style={styles.pageBackground} />
      </Page>
    </Document>
  </PDFViewer>
);

export default UpsCopyPdf;