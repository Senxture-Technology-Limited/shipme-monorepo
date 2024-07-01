import JSZip from "jszip";
import { saveAs } from 'file-saver';
import awb from "./awb";
import { fileService } from "../services/file.service";

export default {
  downloadBatchZip: async (batch_id, orderList, userType) => {
    const name = `batch-order-${batch_id}`;
    var zip = new JSZip();
    var z = zip.folder(name);

    for (const order of orderList) {
      await addToZip(z, order, userType);
    }

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  },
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

async function addToZip(z, order, userType) {
  const prefix = `order-${order.order_id}`
  const f = z.folder(prefix)
  const partner = order?.credential_rating?.credential?.partner || order?.vendor;
  switch (partner) {
    case "ups":
      await addUpsToZip(f, order, userType)
      break;
    case "dhl":
      await addDhlToZip(f, order, userType)
      break;
    case "fedex":
      await addFedexToZip(f, order, userType)
      break;
    case "kld":
      await addKldToZip(f, order, userType)
      break;
  }
}

async function addUpsToZip(z, order, userType) {
  let awbPdfList = []
  let awbPngList = []
  let invoice = null
  let copy = null
  for (const document of order?.document_list || []) {
    const file = await fileService.download(document?.file?.id, userType)
    if (document?.type == 'label') awbPngList.push(file.data)
    if (document?.type == 'invoice') invoice = file.data
    if (document?.type == 'copy') copy = file.data
  }

  if (awbPngList.length > 0) {
    for (const png of awbPngList) {
      const rotated = await awb.rotateBase64Image(`data:image/png;base64,${png}`, 90)
      awbPdfList.push(rotated)
    }
    z.file(`airwaybill-${order.order_id}.pdf`, await awb.base64ImageListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.order_id}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const resp = await fileService.download(order?.invoice?.upload_file_id, userType)
    z.file(`uploaded-invoice-${order.order_id}.pdf`, resp.data, { base64: true })
  }

  if (!!copy) {
    z.file(`ups-copy-${order.order_id}.pdf`, copy, { base64: true })
  }
  if (order?.additional?.ups_copy) {
    z.file(`ups-copy-${order.order_id}.pdf`, order?.additional?.ups_copy, { base64: true })
  }
}

async function addDhlToZip(z, order, userType) {
  let awbPdfList = []
  let invoice = null
  for (const document of order?.document_list || []) {
    const file = await fileService.download(document?.file?.id, userType)
    if (document?.type == 'label') awbPdfList.push(file.data)
    if (document?.type == 'invoice') invoice = file.data
  }

  if (awbPdfList.length > 0) {
    z.file(`airwaybill-${order.order_id}.pdf`, await awb.base64PdfListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.order_id}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const resp = await fileService.download(order?.invoice?.upload_file_id, userType)
    z.file(`uploaded-invoice-${order.order_id}.pdf`, resp.data, { base64: true })
  }
}

async function addFedexToZip(z, order, userType) {
  let awbPdfList = []
  let invoice = null
  for (const document of order?.document_list || []) {
    const file = await fileService.download(document?.file?.id, userType)
    if (document?.type == 'label') awbPdfList.push(file.data)
    if (document?.type == 'invoice') invoice = file.data
  }

  if (awbPdfList.length > 0) {
    z.file(`airwaybill-${order.order_id}.pdf`, await awb.base64PdfListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.order_id}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const resp = await fileService.download(order?.invoice?.upload_file_id, userType)
    z.file(`uploaded-invoice-${order.order_id}.pdf`, resp.data, { base64: true })
  }
}

async function addKldToZip(z, order, userType) {
  let copyPdfList = []
  let awbPdfList = []
  let invoice = null
  for (const document of order?.document_list || []) {
    const file = await fileService.download(document?.file?.id, userType)
    if (document?.type == 'copy') copyPdfList.push(file?.data)
    if (document?.type == 'label') awbPdfList.push(file?.data)
    if (document?.type == 'invoice') invoice = file?.data
  }

  if (copyPdfList.length > 0) {
    z.file(`copy-${order.order_id}.pdf`, await awb.pdfBufferListToPdf(copyPdfList));
  }

  if (awbPdfList.length > 0) {
    z.file(`airwaybill-${order.order_id}.pdf`, await awb.pdfBufferListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.order_id}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const resp = await fileService.download(order?.invoice?.upload_file_id, userType)
    z.file(`uploaded-invoice-${order.order_id}.pdf`, resp.data, { base64: true })
  }
}
