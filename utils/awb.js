import jsPDF from 'jspdf';
import UPNG from 'upng-js';

export default {
  base64ImageListToPdf: (base64ImageList) => {
    const pdf = new jsPDF('p', 'mm', 'a4');
    for (let i = 0; i < base64ImageList.length; i++) {
      const img = base64ImageList[i]
      const imgProps = pdf.getImageProperties(img);
      // const imgWidth = pdf.internal.pageSize.getWidth();
      const imgWidth = 101.6;
      const imgHeight = (imgProps.height * imgWidth) / imgProps.width;

      // const imgHeight = pdf.internal.pageSize.getHeight();
      // const imgWidth = (imgProps.width * imgHeight) / imgProps.height;

      if (i !== 0) {
        pdf.addPage();
      }
      pdf.addImage(img, 'PNG', 0, 0, imgWidth, imgHeight);
    }

    return pdf.output('blob');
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

      ctx.save()
      resolve(canvas.toDataURL())

      // let imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      // base64PngOptimize({
      //   buffer: imageData.data.buffer,
      //   width: imageData.width,
      //   height: imageData.height
      // }).then(optimizedBase64 => {
      //   resolve(optimizedBase64)
      // })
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