import JSZip from "jszip";
import { saveAs } from 'file-saver';

export default AdminShipmentVendorDetails

function AdminShipmentVendorDetails({ order }) {
  const { order_id, vendor, vendor_req, vendor_resp } = order;

  switch (vendor) {
    case "ups":
      return <>
        <AdminShipmentUpsDetails
          order={order}
          order_id={order_id}
          details={vendor_resp}
        />
      </>
    default:
      return <></>;
  }
}

function AdminShipmentUpsDetails({ order, order_id, details }) {
  const result = details?.ShipmentResponse?.ShipmentResults

  const billingWeight = result?.BillingWeight
  const negotiatedTotalCharges = result?.NegotiatedRateCharges?.TotalCharge

  function downloadLabels() {
    const name = `order-labels-${order_id}`;
    var zip = new JSZip();
    var img = zip.folder(name);

    let packages = result?.PackageResults || []
    packages = Array.isArray(packages) ? packages : [packages];
    packages.forEach((result, i) => {
      img.file(`${name}-${i + 1}.png`, result?.ShippingLabel?.GraphicImage, { base64: true });
    })

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  }

  function downloadZip() {
    const name = `order-${order_id}`;
    var zip = new JSZip();
    var img = zip.folder(name);

    let packages = result?.PackageResults || []
    packages = Array.isArray(packages) ? packages : [packages];
    packages.forEach((result, i) => {
      img.file(`label-${order_id}-${i + 1}.png`, result?.ShippingLabel?.GraphicImage, { base64: true });
    })
    if (result?.Form?.Image?.GraphicImage) {
      img.file(`commerical-invoice-${order_id}.pdf`, result?.Form?.Image?.GraphicImage, { base64: true })
    }

    zip.generateAsync({ type: "blob" }).then(function (content) {
      saveAs(content, `${name}.zip`);
    });
  }

  return <>
    <div className="row">
      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Billing Weight</label>
        <p>{billingWeight?.Weight} {billingWeight?.UnitOfMeasurement?.Code}</p>
      </div>

      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Total Charges (Negotiated)</label>
        <p>{negotiatedTotalCharges?.MonetaryValue} {negotiatedTotalCharges?.CurrencyCode}</p>
      </div>

      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Shipment Identification Number</label>
        <p>{result?.ShipmentIdentificationNumber}</p>
      </div>

      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">UPS Copy</label>
        <p><a className="btn btn-primary" target="_blank" href={`/admin/shipment-order/ups-copy?id=${order.id}`} rel="noopener noreferrer">Download</a></p>
      </div>

      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Labels & Invoice</label>
        <p><a className="btn btn-primary" onClick={downloadZip}>Download</a></p>
      </div>
    </div>
  </>
}
