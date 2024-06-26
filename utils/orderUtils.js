import JSZip from "jszip";
import { saveAs } from 'file-saver';
import awb from "./awb";
import { fileService } from "../services/file.service";

export default {
  downloadZip: async (order, order_id, result, userType) => {
    const name = `order-${order_id}`;
    var zip = new JSZip();
    var z = zip.folder(name);

    let packages = result?.PackageResults || []
    packages = Array.isArray(packages) ? packages : [packages];
    let awbImageList = []
    for (let i = 0; i < packages.length; i++) {
      const result = packages[i];
      const awbImageBase64 = result?.ShippingLabel?.GraphicImage
      if (awbImageBase64) {
        const rotatedImage = await awb.rotateBase64Image(`data:image/png;base64,${awbImageBase64}`, 90)
        awbImageList.push(rotatedImage)
      }
    }
    if (awbImageList.length > 0) {
      z.file(`airwaybill-${order_id}.pdf`, awb.base64ImageListToPdf(awbImageList));
    }

    if (result?.Form?.Image?.GraphicImage) {
      z.file(`commerical-invoice-${order_id}.pdf`, result?.Form?.Image?.GraphicImage, { base64: true })
    }

    if (order?.invoice?.upload_file_id) {
      const resp = await fileService.download(order?.invoice?.upload_file_id, userType)
      z.file(`uploaded-invoice-${order_id}.pdf`, resp.data, { base64: true })
    }
    
    if (order?.additional?.ups_copy) {
      z.file(`ups-copy-${order_id}.pdf`, order?.additional?.ups_copy, { base64: true })
    }

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  }
}