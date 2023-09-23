import orderUtils from "../../utils/orderUtils";

export default DashboardShipmentVendorDetails

function DashboardShipmentVendorDetails({ order }) {
  const { order_id, vendor, vendor_req, vendor_resp } = order;

  switch (vendor) {
    case "ups":
      return <>
        <DashboardShipmentUpsDetails
          order={order}
          order_id={order_id}
          details={vendor_resp}
        />
      </>
    default:
      return <></>;
  }
}

function DashboardShipmentUpsDetails({ order, order_id, details }) {
  const result = details?.ShipmentResponse?.ShipmentResults
  function downloadZip() { orderUtils.downloadZip(order_id, result) }

  return <>
    <div className="row">
      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
        <label className="form-label">UPS Copy</label>
        <p><a className="btn btn-primary" target="_blank" href={`/dashboard/order/ups-copy?id=${order.id}`} rel="noopener noreferrer">Download</a></p>
      </div>

      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
        <label className="form-label">Labels & Invoice</label>
        <p><a className="btn btn-primary" onClick={downloadZip}>Download</a></p>
      </div>
    </div>
  </>
}
