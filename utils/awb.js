import jsPDF from 'jspdf';
const { PDFDocument } = require('pdf-lib');
import UPNG from 'upng-js';

export default {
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
  },
  rotateBase64Image,
  base64PngOptimize,
}

async function rotateBase64Image(imageBase64, degrees) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.src = imageBase64;
    img.onload = () => {
      const ratio = window.devicePixelRatio || 1;

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (degrees % 180 === 90) {
        canvas.width = img.height * ratio;
        canvas.height = img.width * ratio;

        canvas.style.width = img.height + 'px';
        canvas.style.height = img.width + 'px';
      } else {
        canvas.width = img.width * ratio;
        canvas.height = img.height * ratio;

        canvas.style.width = img.width + 'px';
        canvas.style.height = img.height + 'px';
      }

      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((degrees * Math.PI) / 180);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.scale(ratio, ratio);

      let imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      base64PngOptimize({
        buffer: imageData.data.buffer,
        width: imageData.width,
        height: imageData.height
      }).then(optimizedBase64 => {
        resolve(optimizedBase64)
      })
    };
    img.onerror = reject;
  });
}

async function base64PngOptimize({ buffer, width, height }) {
  return new Promise((resolve, reject) => {
    const optimizedPng = UPNG.encode([buffer], width, height, 256);

    // Convert the optimized image back to a base64 string
    const blob = new Blob([optimizedPng], { type: 'image/png' });
    const reader = new FileReader();
    reader.onload = function () {
      resolve(reader.result);
    };
    reader.readAsDataURL(blob);
  })
}