import orderUtils from "../../utils/orderUtils";
import ShipmentVendorDetails from "./ShipmentVendorDetails";

export default AdminShipmentVendorDetails

function AdminShipmentVendorDetails({ order }) {
  const { order_id, vendor_resp } = order;
  const partner = order?.credential_rating?.credential?.partner || order?.vendor;
  switch (partner) {
    case "ups":
      return <>
        <AdminShipmentUpsDetails
          order={order}
          order_id={order_id}
          details={vendor_resp}
        />
      </>
    case "dhl":
      return <>
        <AdminShipmentDhlDetails
          order={order}
          order_id={order_id}
          details={vendor_resp}
        />
      </>
    case "fedex":
      return <>
        <AdminShipmentFedexDetails
          order={order}
          order_id={order_id}
          details={vendor_resp}
        />
      </>
    case "kld":
      return <>
        <AdminShipmentKldDetails
          order={order}
          order_id={order_id}
          details={vendor_resp}
        />
      </>
    case "k5":
      // TODO: OMG
      return <>
        <AdminShipmentKldDetails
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

  function downloadZip() { orderUtils.downloadZip(order, order_id, result, "admin") }

  return <>
    <ShipmentVendorDetails order={order} userType={'admin'} />

    <div className="row">
      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Billing Weight</label>
        <p>{billingWeight?.Weight} {billingWeight?.UnitOfMeasurement?.Code}</p>
      </div>

      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Total Charges (Negotiated)</label>
        <p>{negotiatedTotalCharges?.MonetaryValue} {negotiatedTotalCharges?.CurrencyCode}</p>
      </div>
    </div>
  </>
}

function AdminShipmentDhlDetails({ order, order_id, details }) {
  return <>
    <ShipmentVendorDetails order={order} userType={'admin'} />
  </>
}

function AdminShipmentFedexDetails({ order, order_id, details }) {
  return <>
    <ShipmentVendorDetails order={order} userType={'admin'} />
  </>
}

function AdminShipmentKldDetails({ order, order_id, details }) {
  return <>
    <ShipmentVendorDetails order={order} userType={'admin'} />
  </>
}


