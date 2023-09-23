import jsPDF from 'jspdf';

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
    console.log("omg img", base64ImageList)
    const pdf = new jsPDF('p', 'mm', 'a4');
    for (let i = 0; i < base64ImageList.length; i++) {
      const img = base64ImageList[i]
      const imgProps = pdf.getImageProperties(img);
      const pdfHeight = pdf.internal.pageSize.getHeight();;
      const pdfWidth = (imgProps.width * pdfHeight) / imgProps.height;

      const x = (pdf.internal.pageSize.getWidth() - pdfWidth) / 2

      if (i !== 0) {
        pdf.addPage();
      }
      pdf.addImage(img, 'PNG', x, 0, pdfWidth, pdfHeight);
    }

    pdf.save("download.pdf"); // TODO: OMG
    return pdf.output('blob');
  },
}