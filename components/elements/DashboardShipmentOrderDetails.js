import { vendorService } from "../../services/vendor.service";
import DashboardShipmentVendorDetails from "./DashboardShipmentVendorDetails";
import { shipmentOrderService } from "../../services/shipment.order.service";
import ShipmentOrderForm from "../form/ShipmentOrderForm";

import dayjs from 'dayjs';
import ShipmentOrderTracking from "./ShipmentOrderTracking";

function DashboardShipmentOrderDetails({ user, userConfig, order }) {
  userConfig = userConfig || {}

  let orderInitValues = { ...(order || {}) }
  let pickup = orderInitValues.pickup || {}
  pickup.pickup_date_dayjs = dayjs(pickup.pickup_date_dayjs)
  pickup.ready_time_dayjs = dayjs(pickup.ready_time_dayjs)
  pickup.close_time_dayjs = dayjs(pickup.close_time_dayjs)
  orderInitValues.pickup = pickup

  const isHk = () => {
    return !["MM", "US", "LR"].includes(order.shipper_country_a2.toUpperCase())
  }

  const getCmOrInch = () => {
    return isHk() ? "CM" : "IN"
  }

  const getKgOrPounds = () => {
    return isHk() ? "KG" : "Pounds"
  }

  return (
    <>
      {
        order.status == 'pending_submit' ?
          <>
            <h4 className="card-title mb-3">Order ({order.order_id})</h4>
            {order.vendor_err ? <a className="text-danger">ERROR (Order): {order.vendor_err.apierrormsg}</a> : null}
            {order.pickup_err?.headers ? <a className="text-danger">ERROR (Pickup): {order.pickup_err.headers.apierrormsg}</a> : null}
            < hr className="dropdown-divider my-4" />
            <ShipmentOrderForm
              user={user}
              userConfig={userConfig}
              values={order}
              onSubmit={(resp) => {
                if (resp) window.location.reload();
              }}
            />
          </> : <>
            <h4 className="card-title mb-3">Order ({order.order_id})</h4>
            <hr className="dropdown-divider my-4" />

            <h4 className="card-title mb-3">Order Details</h4>
            <div className="row">
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Order Status</label>
                <p> {shipmentOrderService.getStatusDisplayName(order)} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Price</label>
                <p> {order.price_amt ? (order.price_amt + ' ' + (order.price_ccy || order.quotation_ccy || '')) : 'N/A'} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Billing Weight</label>
                <p>{order?.billing_weight} KG</p>
              </div>
              {
                order?.pickup_resp ? <>
                  <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                    <label className="form-label">PRN (Pickup Request Number)</label>
                    <p>{order.pickup_resp.PickupCreationResponse?.PRN}</p>
                  </div>
                </> : <></>
              }
              {
                order.vendor_resp ? <>
                  <DashboardShipmentVendorDetails order={order} />
                </> : <></>
              }
            </div>

            <hr className="dropdown-divider my-4" />
            <h4 className="card-title mb-3">Tracking</h4>
            <div className="row">
              <div className="col-xxl-9 col-xl-9 col-lg-9">
                {
                  order.tracking && <ShipmentOrderTracking tracking={order?.tracking} />
                }
              </div>
            </div>

            <hr className="dropdown-divider my-4" />
            <div className="row">
              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <h4 className="card-title mb-3">Shipper Information</h4>
                <div className="row">
                  <label className="form-label">Country</label>
                  <p> {order.shipper_country_a2 || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Postal Code</label>
                  <p> {order.shipper_postcode || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">State/Province Code</label>
                  <p> {order.shipper_spcode || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">City</label>
                  <p> {order.shipper_city || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Address Line 1</label>
                  <p> {order.shipper_addr || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Address Line 2</label>
                  <p> {order.shipper_addr_2 || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Street</label>
                  <p> {order.shipper_street || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Contact Name</label>
                  <p> {order.shipper_name || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Phone Number</label>
                  <p> {order.shipper_phone_no || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Company Name</label>
                  <p> {order.shipper_company_name || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Email</label>
                  <p> {order.shipper_email || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Reference No.</label>
                  <p> {order.shipper_ref_no || 'N/A'} </p>
                </div>
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <h4 className="card-title mb-3">Receiver Information</h4>
                <div className="row">
                  <label className="form-label">Country</label>
                  <p> {order.receiver_country_a2 || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Postal Code</label>
                  <p> {order.receiver_postcode || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">State/Province Code</label>
                  <p> {order.receiver_spcode || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">City</label>
                  <p> {order.receiver_city || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Address Line 1</label>
                  <p> {order.receiver_addr || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Address Line 2</label>
                  <p> {order.receiver_addr_2 || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Street</label>
                  <p> {order.receiver_street || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Contact Name</label>
                  <p> {order.receiver_name || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Phone Number</label>
                  <p> {order.receiver_phone_no || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Company Name</label>
                  <p> {order.receiver_company_name || 'N/A'} </p>
                </div>
                <div className="row">
                  <label className="form-label">Email</label>
                  <p> {order.receiver_email || 'N/A'} </p>
                </div>
              </div>
            </div>

            <hr className="dropdown-divider my-4" />
            <h4 className="card-title mb-3">Packages</h4>

            <table className="table">
              <thead>
                <tr>
                  <th></th>
                  <th>Weight</th>
                  <th>Dimension (L x W x H)</th>
                  <th>Quantity</th>
                </tr>
              </thead>
              <tbody>
                {order.packages?.map((pkg, index) => {
                  return <tr>
                    <td> Package {index + 1} </td>
                    <td> {pkg.weight + ' (' + getKgOrPounds() + ')'} </td>
                    <td> {pkg.length + ' x ' + pkg.width + ' x ' + pkg.height + ' (' + getCmOrInch() + ')'} </td>
                    <td> {pkg.quantity} </td>
                  </tr>
                })}
              </tbody>
            </table>

            <div className="row"><div className="col-xxl-12 col-xl-12 col-lg-12 mb-3" /></div>

            <hr className="dropdown-divider my-4" />
            <h4 className="card-title mb-3">Services</h4>

            <div className="row">
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Service</label>
                <p> {(order.service && vendorService.getVendorServiceMap()[order.vendor + ';' + order.service]) || 'N/A'} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Signature</label>
                <p> {order.signature_type || 'N/A'} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Declared Value</label>
                <p> {(order.declared_val_amt || '0') + ' ' + (order?.declared_val_ccy || '')} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Duty & Tax (Pay By)</label>
                <p> {order.tnd_pay_by || 'N/A'} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">IOSS Number</label>
                <p> {order.ioss_no || 'N/A'} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Specific Good Description</label>
                <p> {order.spec_good_desc} </p>
              </div>
            </div>
          </>
      }
    </>
  );
}
export default DashboardShipmentOrderDetails;
