import JSZip from "jszip";
import { saveAs } from 'file-saver';
import awb from "./awb";
import { fileService } from "../services/file.service";

export default {
  downloadBatchZip: async (batch, userType) => {
    const name = `batch-order-${batch.id}`;
    var zip = new JSZip();
    var z = zip.folder(name);

    const fileIdList = batch.shipment_order_list.reduce((fileIdList, order) => {
      order.document_list?.forEach(document => { fileIdList.push(document.file.id); });
      if (!!order.invoice?.upload_file_id) fileIdList.push(order.invoice?.upload_file_id);
      return fileIdList;
    }, []);
    const resp = await fileService.downloadInBatch(fileIdList, userType);
    const fileMap = resp.data?.reduce((fileMap, file) => { fileMap[file.fileId] = file.data; return fileMap; }, {});

    for (const order of batch.shipment_order_list) {
      await addToZip(z, order, fileMap, userType);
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

async function addToZip(z, order, fileMap, userType) {
  const prefix = !!order.shipper_ref_no ? `order-${order.track_no}-${order.shipper_ref_no}` : `order-${order.track_no}`;
  const f = z.folder(prefix)
  const partner = order?.credential_rating?.credential?.partner || order?.vendor;
  switch (partner) {
    case "ups":
      await addUpsToZip(f, order, fileMap, userType)
      break;
    case "dhl":
      await addDhlToZip(f, order, fileMap, userType)
      break;
    case "fedex":
      await addFedexToZip(f, order, fileMap, userType)
      break;
    case "kld":
      await addKldToZip(f, order, fileMap, userType)
      break;
  }
}

async function addUpsToZip(z, order, fileMap, userType) {
  let awbPdfList = []
  let awbPngList = []
  let invoice = null
  let copy = null
  for (const document of order?.document_list || []) {
    const base64 = fileMap[document?.file?.id]
    if (document?.type == 'label') awbPngList.push(base64)
    if (document?.type == 'invoice') invoice = base64
    if (document?.type == 'copy') copy = base64
  }

  if (awbPngList.length > 0) {
    for (const png of awbPngList) {
      const rotated = await awb.rotateBase64Image(`data:image/png;base64,${png}`, 90)
      awbPdfList.push(rotated)
    }
    z.file(`airwaybill-${order.track_no}.pdf`, awb.base64ImageListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.track_no}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const base64 = fileMap[order?.invoice?.upload_file_id]
    z.file(`uploaded-invoice-${order.track_no}.pdf`, base64, { base64: true })
  }

  if (!!copy) {
    z.file(`ups-copy-${order.track_no}.pdf`, copy, { base64: true })
  } else if (order?.additional?.ups_copy) {
    z.file(`ups-copy-${order.track_no}.pdf`, order?.additional?.ups_copy, { base64: true })
  }
}

async function addDhlToZip(z, order, fileMap, userType) {
  let awbPdfList = []
  let invoice = null
  for (const document of order?.document_list || []) {
    const base64 = fileMap[document?.file?.id]
    if (document?.type == 'label') awbPdfList.push(base64)
    if (document?.type == 'invoice') invoice = base64
  }

  if (awbPdfList.length > 0) {
    z.file(`airwaybill-${order.track_no}.pdf`, await awb.base64PdfListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.track_no}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const base64 = fileMap[order?.invoice?.upload_file_id]
    z.file(`uploaded-invoice-${order.track_no}.pdf`, base64, { base64: true })
  }
}

async function addFedexToZip(z, order, fileMap, userType) {
  let awbPdfList = []
  let invoice = null
  for (const document of order?.document_list || []) {
    const base64 = fileMap[document?.file?.id]
    if (document?.type == 'label') awbPdfList.push(base64)
    if (document?.type == 'invoice') invoice = base64
  }

  if (awbPdfList.length > 0) {
    z.file(`airwaybill-${order.track_no}.pdf`, await awb.base64PdfListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.track_no}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const base64 = fileMap[order?.invoice?.upload_file_id]
    z.file(`uploaded-invoice-${order.track_no}.pdf`, base64, { base64: true })
  }
}

async function addKldToZip(z, order, fileMap, userType) {
  let copyPdfList = []
  let awbPdfList = []
  let invoice = null
  for (const document of order?.document_list || []) {
    const base64 = fileMap[document?.file?.id]
    if (document?.type == 'copy') copyPdfList.push(base64)
    if (document?.type == 'label') awbPdfList.push(base64)
    if (document?.type == 'invoice') invoice = base64
  }

  if (copyPdfList.length > 0) {
    z.file(`copy-${order.track_no}.pdf`, await awb.pdfBufferListToPdf(copyPdfList));
  }

  if (awbPdfList.length > 0) {
    z.file(`airwaybill-${order.track_no}.pdf`, await awb.pdfBufferListToPdf(awbPdfList));
  }

  if (!!invoice) {
    z.file(`commerical-invoice-${order.track_no}.pdf`, invoice, { base64: true })
  } else if (!!order?.invoice?.upload_file_id) {
    const base64 = fileMap[order?.invoice?.upload_file_id]
    z.file(`uploaded-invoice-${order.track_no}.pdf`, base64, { base64: true })
  }
}
