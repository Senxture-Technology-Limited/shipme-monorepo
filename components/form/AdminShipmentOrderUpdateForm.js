import moment from "moment";
import { vendorService } from "../../services/vendor.service";

const BUSINESS_INDICATOR_DISPLAY_MAP = {
  b2b: "B2B - Business to Business",
  b2c: "B2C - Business to Consumer",
}

function AdminShipmentOrderUpdateForm({ order, onQuote }) {
  return (
    <>
      <h4 className="card-title mb-3">Order ({order.order_id})</h4>

      <div className="row" key="order-details">
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">User</label>
          <p> {order.user?.acct_no} ({order.user?.name}) </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Order Status</label>
          <p> {order.status} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Created Time</label>
          <p> {moment(new Date(order.createdAt)).format('YYYY-MM-DD HH:mm:SS')} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Specific Good Description</label>
          <p> {order.spec_good_desc} </p>
        </div>
      </div>

      <h4 className="card-title mb-3">Shipper Information</h4>

      <div className="row">
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Country</label>
          <p> {order.shipper_country_a2 || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Postal Code</label>
          <p> {order.shipper_postcode || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">State/Province Code</label>
          <p> {order.shipper_spcode || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">City</label>
          <p> {order.shipper_city || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Street</label>
          <p> {order.shipper_street || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Address</label>
          <p> {order.shipper_addr || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Contact Name</label>
          <p> {order.shipper_name || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Phone Number</label>
          <p> {order.shipper_phone_no || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Company Name</label>
          <p> {order.shipper_company_name || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Email</label>
          <p> {order.shipper_email || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Reference No.</label>
          <p> {order.shipper_ref_no || 'N/A'} </p>
        </div>
      </div>

      <h4 className="card-title mb-3">Receiver Information</h4>

      <div className="row">
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Country</label>
          <p> {order.receiver_country_a2 || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Postal Code</label>
          <p> {order.receiver_postcode || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">State/Province Code</label>
          <p> {order.receiver_spcode || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">City</label>
          <p> {order.receiver_city || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Street</label>
          <p> {order.receiver_street || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Address</label>
          <p> {order.receiver_addr || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Contact Name</label>
          <p> {order.receiver_name || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Phone Number</label>
          <p> {order.recevier_phone_no || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Company Name</label>
          <p> {order.receiver_company_name || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Email</label>
          <p> {order.receiver_email || 'N/A'} </p>
        </div>
      </div>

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
              <td> {pkg.length + ' x ' + pkg.weight + ' x ' + pkg.height + ' (CM)'} </td>
              <td> {pkg.quantity} </td>
            </tr>
          })}
        </tbody>
      </table>

      <div className="row"><div className="col-xxl-12 col-xl-12 col-lg-12 mb-3" /></div>

      <h4 className="card-title mb-3">Services</h4>

      <div className="row">
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Service</label>
          <p> {(order.service && vendorService.getVendorServiceMap()[order.service]) || 'N/A'} </p>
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
          <label className="form-label">HS Code</label>
          <p> {order.hs_code || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">IOSS Number</label>
          <p> {order.ioss_no || 'N/A'} </p>
        </div>
      </div>

      <button
        type="submit"
        className="btn btn-primary mr-2"
        disabled={false}
        onClick={() => { onUpdate(order, fields) }}
      >
        Update
      </button>
    </>
  );
}
export default AdminShipmentOrderUpdateForm;
