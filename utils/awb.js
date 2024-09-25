import jsPDF from 'jspdf';
const { PDFDocument } = require('pdf-lib');
import UPNG from 'upng-js';

export default {
  coverUpsSenderDetails: (imageBase64, order) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.src = imageBase64;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        // Draw a white square
        const squareHeight = 400;
        const squareWidth = 430;
        const squareX = 2;
        const squareY = 2;
        ctx.fillStyle = 'white';
        ctx.fillRect(squareX, squareY, squareWidth, squareHeight);

        // Cover shipper info
        ctx.font = '20px Arial';
        ctx.fillStyle = 'black';

        ctx.fillText(`${order.shipper_name?.toUpperCase()}`, 15, 20);
        ctx.fillText(`${order.shipper_phone_no}`, 15, 40);
        ctx.fillText(`${order.shipper_company_name?.toUpperCase()}`, 15, 60);
        ctx.fillText(`${order.shipper_addr?.toUpperCase()}`, 15, 80);
        ctx.fillText(`${order.shipper_country_a2?.toUpperCase()}`, 15, 100);

        // Cover shipper info
        ctx.font = 'bold 30px Arial';
        ctx.fillText(`SHIP TO.`, 15, 161);

        ctx.font = '30px Arial';
        ctx.fillText(`${order.receiver_name?.toUpperCase()}`, 60, 185);
        ctx.fillText(`${order.receiver_phone_no}`, 60, 210);
        ctx.fillText(`${order.receiver_company_name?.toUpperCase()}`, 60, 235);
        ctx.fillText(`${order.receiver_addr?.toUpperCase()}`, 60, 260);
        ctx.fillText(`${order.receiver_country_a2?.toUpperCase()}`, 60, 285);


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
  },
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
  },
  base64PngOptimize,

  pdfBufferListToPdf: async (pdfBufferList) => {
    const mergedPdf = await PDFDocument.create();
    for (const pdfBuffer of pdfBufferList) {
      const pdf = await PDFDocument.load(pdfBuffer);
      const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
      copiedPages.forEach((page) => mergedPdf.addPage(page));
    }

    return await mergedPdf.save();
  },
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