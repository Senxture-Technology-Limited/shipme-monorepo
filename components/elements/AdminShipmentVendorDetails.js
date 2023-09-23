import orderUtils from "../../utils/orderUtils";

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

  function downloadZip() { orderUtils.downloadZip(order_id, result) }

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
      {
        order?.pickup_resp ? <>
          <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
            <label className="form-label">PRN (Pickup Request Number)</label>
            <p>{order.pickup_resp.PickupCreationResponse?.PRN}</p>
          </div>
        </> : <></>
      }
    </div>

    <div className="row">
      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
        <label className="form-label">UPS Copy</label>
        <p><a className="btn btn-primary" target="_blank" href={`/admin/shipment-order/ups-copy?id=${order.id}`} rel="noopener noreferrer">Download</a></p>
      </div>

      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
        <label className="form-label">Labels & Invoice</label>
        <p><a className="btn btn-primary" onClick={downloadZip}>Download</a></p>
      </div>
    </div>
  </>
}
