import jsPDF from 'jspdf';
const { PDFDocument } = require('pdf-lib');

export default {
  rotateBase64Image: (imageBase64, degrees) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.src = imageBase64;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = img.height;
        canvas.height = img.width;
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((degrees * Math.PI) / 180);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        resolve(canvas.toDataURL());
      };
      img.onerror = reject;
    });
  },
  base64ImageListToPdf: (base64ImageList) => {
    const pdf = new jsPDF('p', 'mm', 'a4');
    for (let i = 0; i < base64ImageList.length; i++) {
      const img = base64ImageList[i]
      const imgProps = pdf.getImageProperties(img);
      // const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfWidth = 101.6;
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

      if (i !== 0) {
        pdf.addPage();
      }
      pdf.addImage(img, 'PNG', 0, 0, pdfWidth, pdfHeight);
    }

    return pdf.output('blob');
  },
  base64PdfListToPdf: async (base64PdfList) => {
    const mergedPdf = await PDFDocument.create();
    for (const base64Pdf of base64PdfList) {
      const buffer = Uint8Array.from(Buffer.from(base64Pdf, 'base64'));
      const pdfDoc = await PDFDocument.load(buffer);
      const copiedPages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
      copiedPages.forEach((page) => { mergedPdf.addPage(page); });
    }

    // Serialize the merged PDFDocument to bytes (Uint8Array)
    return await mergedPdf.save();
  }
}