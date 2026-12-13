import { useEffect, useState } from "react";
import orderUtils from "../../utils/orderUtils";
import awb from "../../utils/awb";
import JSZip from "jszip";
import { fileService } from "../../services/file.service";

export default function ShipmentVendorDetails({ order, userType }) {
  const partner = order?.credential_rating?.credential?.partner || order?.vendor;

  const [downloadBtnList, setDownloadBtnList] = useState(null)
  const [shipmentId, setShipmentId] = useState(null)
  const [prn, setPrn] = useState(null)
  const [isInvoiceUploaded, setIsInvoiceUploaded] = useState(false)

  let getDetails = async (order, userType) => { return [null, null, null] }
  switch (partner) {
    case "ups":
      getDetails = upsGetShipmentDetails
      break
    case "dhl":
      getDetails = dhlGetShipmentDetails
      break
    case "fedex":
      getDetails = fedexGetShipmentDetails
      break
    case "kld":
      getDetails = kldGetShipmentDetails
      break
    case "k5":
      getDetails = k5GetShipmentDetails
      break
  }

  useEffect(() => {
    getDetails(order, userType).then(([downloadBtnList, shipmentId, prn, isInvoiceUploaded]) => {
      setDownloadBtnList(downloadBtnList)
      setShipmentId(shipmentId)
      setPrn(prn)
      setIsInvoiceUploaded(isInvoiceUploaded)
    })
  }, [order, userType])

  return <>
    <ShipmentDetails
      downloadBtnList={downloadBtnList}
      shipmentId={shipmentId}
      prn={prn}
      isInvoiceUploaded={isInvoiceUploaded}
    />
  </>
}

async function upsGetShipmentDetails(order, userType) {
  const result = order?.vendor_resp?.ShipmentResponse?.ShipmentResults

  function downloadZip() { orderUtils.downloadZip(order, order?.order_id, result, userType) }

  const downloadBtnList = <>
    <a className="btn btn-primary" onClick={downloadZip}>Labels & Invoice</a>
  </>
  const shipmentId = result?.ShipmentIdentificationNumber
  const prn = order?.pickup_resp?.PickupCreationResponse?.PRN;

  const isInvoiceRequiresUpload = !!order?.invoice?.upload_file_id
  const isInvoiceUploadSuccess = !!order?.invoice_resp
  const isInvoiceUploaded = isInvoiceRequiresUpload ? isInvoiceUploadSuccess : null

  return [downloadBtnList, shipmentId, prn, isInvoiceUploaded]
}

async function dhlGetShipmentDetails(order, userType) {
  async function downloadZip() {
    const name = `order-${order.order_id}`;
    var zip = new JSZip();
    var z = zip.folder(name);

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

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  }

  const downloadBtnList = <>
    <a className="btn btn-primary" onClick={downloadZip}>Labels & Invoice</a>
  </>
  const shipmentId = order?.track_no
  const prn = order?.prn;
  const isInvoiceUploaded = !!order?.invoice?.upload_file_id ? true : null

  return [downloadBtnList, shipmentId, prn, isInvoiceUploaded]
}

async function fedexGetShipmentDetails(order, userType) {
  async function downloadZip() {
    const name = `order-${order.order_id}`;
    var zip = new JSZip();
    var z = zip.folder(name);

    let awbPdfList = []
    let invoice = null
    let i = 1
    for (const document of order?.document_list || []) {
      const file = await fileService.download(document?.file?.id, userType)
      if (document?.type == 'label') {
        awbPdfList.push(file.data)
      } else if (document?.type == 'invoice') {
        invoice = file.data
      } else {
        z.file(`${i}_${document?.type?.toLowerCase().replace('_', '-')}-${order.order_id}${document?.file?.ext}`, file.data, { base64: true })
        i = i + 1
      }
    }

    if (awbPdfList.length > 0) {
      z.file(`${i}_airwaybill-${order.order_id}.pdf`, await awb.base64PdfListToPdf(awbPdfList));
      i = i + 1
    }

    if (!!invoice) {
      z.file(`${i}_commerical-invoice-${order.order_id}.pdf`, invoice, { base64: true })
      i = i + 1
    } else if (!!order?.invoice?.upload_file_id) {
      const resp = await fileService.download(order?.invoice?.upload_file_id, userType)
      z.file(`${i}_uploaded-invoice-${order.order_id}.pdf`, resp.data, { base64: true })
      i = i + 1
    }

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  }

  const downloadBtnList = <>
    <a className="btn btn-primary" onClick={downloadZip}>Labels & Invoice</a>
  </>
  const shipmentId = order?.track_no
  const prn = order?.prn;
  const isInvoiceUploaded = !!order?.invoice?.upload_file_id ? true : null

  return [downloadBtnList, shipmentId, prn, isInvoiceUploaded]
}

async function kldGetShipmentDetails(order, userType) {
  async function downloadZip() {
    const name = `order-${order.order_id}`;
    var zip = new JSZip();
    var z = zip.folder(name);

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

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  }

  const downloadBtnList = <>
    <a className="btn btn-primary" onClick={downloadZip}>Labels & Invoice</a>
  </>
  const shipmentId = order?.track_no
  const prn = order?.prn || order?.pickup_resp?.PickupCreationResponse?.PRN;
  const isInvoiceUploaded = order?.invoice?.type == 'self_upload' ? false : !!order?.invoice?.upload_file_id ? true : null

  return [downloadBtnList, shipmentId, prn, isInvoiceUploaded]
}

async function k5GetShipmentDetails(order, userType) {
  async function downloadZip() {
    const name = `order-${order.order_id}`;
    var zip = new JSZip();
    var z = zip.folder(name);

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

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  }

  const downloadBtnList = <>
    <a className="btn btn-primary" onClick={downloadZip}>Labels & Invoice</a>
  </>
  const shipmentId = order?.track_no
  const prn = order?.prn || order?.pickup_resp?.PickupCreationResponse?.PRN;
  const isInvoiceUploaded = !!order?.invoice?.upload_file_id ? true : null

  return [downloadBtnList, shipmentId, prn, isInvoiceUploaded]
}

function ShipmentDetails({ downloadBtnList, shipmentId, prn, isInvoiceUploaded }) {
  return <>
    <div className="row">
      {
        shipmentId ? <>
          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">Download</label>
            <p>
              {downloadBtnList}
            </p>
          </div>

          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">Shipment Identification Number</label>
            <p>{`${shipmentId}`}</p>
          </div>
        </> : <></>
      }
      {
        prn ? <>
          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">PRN (Pickup Request Number)</label>
            <p>{`${prn}`}</p>
          </div>
        </> : <></>
      }
      {
        isInvoiceUploaded == true ? <>
          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">Commercial Invoice</label>
            <p>Uploaded</p>
          </div>
        </> : isInvoiceUploaded == false ? <>
          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">Commercial Invoice</label>
            <p>Failed to Upload, please prepare commercial invoice hard copy</p>
          </div>
        </> : <></>
      }
    </div>
  </>
}
