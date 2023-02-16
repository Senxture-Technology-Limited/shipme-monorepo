import JSZip from "jszip";
import { saveAs } from 'file-saver';

export default AdminShipmentVendorDetails

function AdminShipmentVendorDetails({ order }) {
  const {order_id, vendor, vendor_req, vendor_resp } = order;

  switch (vendor) {
    case "ups":
      return <>
        <AdminShipmentUpsDetails
          order_id={order_id}
          details={vendor_resp}
        />
      </>
    default:
      return <></>;
  }
}

function AdminShipmentUpsDetails({ order_id, details }) {
  const result = details?.ShipmentResponse?.ShipmentResults

  const billingWeight = result?.BillingWeight
  const negotiatedTotalCharges = result?.NegotiatedRateCharges?.TotalCharge

  return <>
    <div className="row">
      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
        <label className="form-label">Billing Weight</label>
        <p>{billingWeight?.Weight} {billingWeight?.UnitOfMeasurement?.Code}</p>
      </div>

      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
        <label className="form-label">Total Charges (Negotiated)</label>
        <p>{negotiatedTotalCharges?.MonetaryValue} {negotiatedTotalCharges?.CurrencyCode}</p>
      </div>

      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
        <label className="form-label">Shipment Identification Number</label>
        <p>{result?.ShipmentIdentificationNumber}</p>
      </div>

      <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
        <label className="form-label">Shipment Package Labels (PNG)</label>
        <p><a className="btn btn-primary" onClick={() => {
          const name = `order-labels-${order_id}`;
          var zip = new JSZip();
          var img = zip.folder(name);

          result?.PackageResults?.forEach((result, i) => {
            img.file(`${name}-${i + 1}.png`, result?.ShippingLabel?.GraphicImage, { base64: true });
          })

          zip.generateAsync({ type: "blob" }).then(function (content) {
            saveAs(content, `${name}.zip`);
          });
        }}>Download</a></p>
      </div>
    </div>
  </>
}
