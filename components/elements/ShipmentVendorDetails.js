import orderUtils from "../../utils/orderUtils";

export default function ShipmentVendorDetails({ order, userType }) {
  const partner = order?.credential_rating?.credential?.partner || order?.vendor;
  let downloadBtnList, shipmentId, prn;

  switch (partner) {
    case "ups":
      [downloadBtnList, shipmentId, prn] = upsGetShipmentDetails(order, userType)
      break
    case "kld":
      [downloadBtnList, shipmentId, prn] = kldGetShipmentDetails(order, userType)
      break
    default:
      return <></>;
  }

  return <>
    <ShipmentDetails
      downloadBtnList={downloadBtnList}
      shipmentId={shipmentId}
      prn={prn}
    />
  </>
}

function upsGetShipmentDetails(order, userType) {
  const result = order?.vendor_resp?.ShipmentResponse?.ShipmentResults

  function downloadUpsCopy() { window.open(`/dashboard/order/ups-copy?id=${order.id}`, '_blank') }
  function downloadZip() { orderUtils.downloadZip(order, order?.order_id, result, userType) }

  const downloadBtnList = <>
    <a className="btn btn-primary" onClick={downloadUpsCopy} rel="noopener noreferrer">UPS Copy</a>
    <a className="btn btn-primary" onClick={downloadZip}>Labels & Invoice</a>
  </>
  const shipmentId = result?.ShipmentIdentificationNumber
  const prn = order?.pickup_resp?.PickupCreationResponse?.PRN;
  return [downloadBtnList, shipmentId, prn]
}

function kldGetShipmentDetails(order, userType) {
  function downloadUpsCopy() { window.open(order?.vendor_resp?.body?.copyPrintPath, '_blank') }
  function downloadLabel() { window.open(order?.vendor_resp?.body?.transNoPrintPath, '_blank'); }
  function downloadInvoice() { window.open(order?.vendor_resp?.body?.invoicePrintPath, '_blank'); }

  const downloadBtnList = <>
    <a className="btn btn-primary" onClick={downloadUpsCopy} rel="noopener noreferrer">UPS Copy</a>
    <a className="btn btn-primary" onClick={downloadLabel}>Labels</a>
    {!!order?.vendor_resp?.body?.invoicePrintPath ? <a className="btn btn-primary" onClick={downloadInvoice}>Invoice</a> : <></>}
  </>
  const shipmentId = order?.vendor_resp?.body?.transNo
  const prn = order?.pickup_resp?.PickupCreationResponse?.PRN;
  return [downloadBtnList, shipmentId, prn]
}

function ShipmentDetails({ downloadBtnList, shipmentId, prn }) {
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
    </div>
  </>
}
