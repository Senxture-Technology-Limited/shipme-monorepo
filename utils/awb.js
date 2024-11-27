import { countries } from 'countries-list';
import jsPDF from 'jspdf';
const { PDFDocument } = require('pdf-lib');
import UPNG from 'upng-js';

export default {
  coverUpsCredentialDetails: (imageBase64, order) => {
    if (order.shipper_country_a2?.toLowerCase() != "hk") {
      return imageBase64;
    }
    return coverUpsShipFromDetails(imageBase64, order);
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

async function coverUpsShipFromDetails(imageBase64, order) {
  if (!order?.additional?.is_credential_address_used) {
    // no need to cover
    return imageBase64
  }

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
      const squareHeight = 125;
      const squareWidth = 430;
      const squareX = 2;
      const squareY = 2;
      ctx.fillStyle = 'white';
      ctx.fillRect(squareX, squareY, squareWidth, squareHeight);

      // Cover shipper info
      ctx.font = '20px Arial';
      ctx.fillStyle = 'black';

      let postalCode = order.shipper_postcode?.toUpperCase()
      if (postalCode == "N/A") postalCode = "NA";

      ctx.fillText(`${order.shipper_name?.toUpperCase()}`, 15, 20);
      ctx.fillText(`${order.shipper_phone_country_code}${order.shipper_phone_no}`, 15, 40);
      ctx.fillText(`${order.shipper_company_name?.toUpperCase()}`, 15, 60);
      ctx.fillText(`${order.shipper_addr?.toUpperCase()}`, 15, 80);
      const country = countries[order.shipper_country_a2?.toUpperCase()]?.name
      ctx.fillText(`${order.shipper_city?.toUpperCase() || country} ${order.shipper_spcode?.toUpperCase()} ${postalCode}`, 15, 100);
      ctx.fillText(`${country}`, 15, 120);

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

async function coverUpsShipToDetails(imageBase64, order) {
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
      const squareHeight = 252;
      const squareWidth = 780;
      const squareX = 2;
      const squareY = 163;
      ctx.fillStyle = 'white';
      ctx.fillRect(squareX, squareY, squareWidth, squareHeight);

      let postalCode = order.receiver_postcode?.toUpperCase()
      if (postalCode == "N/A") postalCode = "NA";

      // Cover shipper info
      ctx.font = '29px Arial';
      ctx.fillStyle = 'black';
      const space = 28;
      let nextLine = 185;

      ctx.fillText(`${order.receiver_name?.toUpperCase()}`, 60, nextLine);
      nextLine += space;
    
      ctx.fillText(`${order.receiver_phone_country_code}${order.receiver_phone_no}`, 60, nextLine);
      nextLine += space;

      ctx.fillText(`${order.receiver_company_name?.toUpperCase()}`, 60, nextLine);
      nextLine += space;

      if (order.receiver_street) {
        ctx.fillText(`${order.receiver_street?.toUpperCase()}`, 60, nextLine);
        nextLine += space;
      }
      if (order.receiver_addr_2) {
        ctx.fillText(`${order.receiver_addr_2?.toUpperCase()}`, 60, nextLine);
        nextLine += space;
      }
      if (order.receiver_addr) {
        ctx.fillText(`${order.receiver_addr?.toUpperCase()}`, 60, nextLine);
        nextLine += space;
      }

      ctx.font = 'bold 45px Arial';
      const country = countries[order.receiver_country_a2?.toUpperCase()]?.name

      nextLine += 10;
      ctx.fillText(`${order.receiver_city?.toUpperCase() || country} ${order.receiver_spcode?.toUpperCase()} ${postalCode}`, 60, nextLine);
      nextLine += space + 15;
      ctx.fillText(`${country?.toUpperCase()}`, 60, nextLine);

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