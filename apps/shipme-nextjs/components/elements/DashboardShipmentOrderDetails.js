import { vendorService } from "../../services/vendor.service";
import ShipmentVendorDetails from "./ShipmentVendorDetails";
import { shipmentOrderService } from "../../services/shipment.order.service";
import ShipmentOrderForm from "../form/ShipmentOrderForm";
import ShipmentOrderError from "./ShipmentOrderError";
import Confirm from "./Confirm";

import dayjs from 'dayjs';
import { useState } from "react";
import { message } from "antd";
import ShipmentOrderTracking from "./ShipmentOrderTracking";
import ShipmentOrderTrackingDeprecated from "./ShipmentOrderTrackingDeprecated";

const BUSINESS_INDICATOR_DISPLAY_MAP = {
  b2b: "B2B - Business to Business",
  b2c: "B2C - Business to Consumer",
}

function DashboardShipmentOrderDetails({ user, userConfig, order }) {
  const [deleting, setDeleting] = useState(false)
  userConfig = userConfig || {}

  const deleteOrder = async () => {
    const confirmed = await Confirm({
      title: "Delete shipment order",
      content: order.vendor === "dhl"
        ? "This order will be removed from your list."
        : "This order will be removed from your list and your order will be cancelled.",
    })
    if (!confirmed) return
    setDeleting(true)
    try {
      const res = await shipmentOrderService.remove(order.id, "user")
      if (!res || res.error) return
      message.success("Order cancelled")
      window.location.assign("/dashboard/order")
    } catch (err) {
    } finally {
      setDeleting(false)
    }
  }

  let orderInitValues = { ...(order || {}) }
  let pickup = orderInitValues.pickup || {}
  pickup.pickup_date_dayjs = dayjs(pickup.pickup_date_dayjs)
  pickup.ready_time_dayjs = dayjs(pickup.ready_time_dayjs)
  pickup.close_time_dayjs = dayjs(pickup.close_time_dayjs)
  orderInitValues.pickup = pickup

  return (
    <>
      {
        order.status === "deleted" || order.status === "cancelled" ?
          <>
            <h4 className="card-title mb-3">Order ({order.order_id})</h4>
            <p className="mb-0">This order has been cancelled.</p>
          </> :
        ['draft', 'pending_submit'].includes(order.status) ?
          <>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h4 className="card-title mb-0">Order ({order.order_id})</h4>
              {shipmentOrderService.canDelete(order) ? <button type="button" className="btn btn-danger" disabled={deleting} onClick={deleteOrder}>DELETE</button> : null}
            </div>
            <ShipmentOrderError order={order} />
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
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h4 className="card-title mb-0">Order ({order.order_id})</h4>
              {shipmentOrderService.canDelete(order) ? <button type="button" className="btn btn-danger" disabled={deleting} onClick={deleteOrder}>DELETE</button> : null}
            </div>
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

              <ShipmentVendorDetails order={order} userType={'user'} />
            </div>

            <hr className="dropdown-divider my-4" />
            <h4 className="card-title mb-3">Tracking</h4>
            <div className="row">
              <div className="col-xxl-9 col-xl-9 col-lg-9">
                {
                  !!order?.tracking && (!!order.tracking.trackNo ? <ShipmentOrderTracking tracking={order?.tracking} /> : <ShipmentOrderTrackingDeprecated tracking={order?.tracking} />)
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
                    <td> {pkg.weight + ' (KG)'} </td>
                    <td> {pkg.length + ' x ' + pkg.width + ' x ' + pkg.height + ' (CM)'} </td>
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
                <p> {order.tax_and_duty?.pay_by || order.tnd_pay_by || 'N/A'} </p>
              </div>
              {order.vendor == "ups" ? <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Business Indicator</label>
                <p> {BUSINESS_INDICATOR_DISPLAY_MAP[order.tax_and_duty?.business_indicator] || 'N/A'} </p>
              </div> : null}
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
