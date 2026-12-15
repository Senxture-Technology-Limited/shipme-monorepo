import moment from "moment";
import { vendorService } from "../../services/vendor.service";
import AdminShipmentOrderReviewForm from "../form/AdminShipmentOrderReviewForm";
import AdminShipmentVendorDetails from "./AdminShipmentVendorDetails";
import CredentialRating from "./CredentialRating";
import ShipmentOrderTracking from "./ShipmentOrderTracking";
import ShipmentOrderError from "./ShipmentOrderError";
import ShipmentOrderTrackingDeprecated from "./ShipmentOrderTrackingDeprecated";

const BUSINESS_INDICATOR_DISPLAY_MAP = {
  b2b: "B2B - Business to Business",
  b2c: "B2C - Business to Consumer",
}

function AdminShipmentOrderDetails({ order, onRefreshQuotation, onUpdate, onSubmitReview }) {
  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="card-title mb-0">Order ({order.order_id})</h4>
        <a
          className="btn btn-success"
          href={`/dashboard/order/create?id=${order.id}`}
          target="_blank"
          rel="noreferrer"
        >
          RECALL
        </a>
      </div>

      {order.status == 'reviewed' && order.review_result == 'approved' ? <></> : <ShipmentOrderError order={order} />}

      <hr className="dropdown-divider my-4" />
      <h4 className="card-title mb-3">Order Details</h4>

      <div className="row">
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">User</label>
          <p> {order.user?.acct_no} ({order.user?.name}) </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Order Status</label>
          <p> {order.status} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Price</label>
          <p> {order.price_amt ? (order.price_amt + ' ' + (order.price_ccy || order.quotation_ccy || '')) : 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Created Time</label>
          <p> {moment(new Date(order.createdAt)).format('YYYY-MM-DD HH:mm:SS')} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Specific Good Description</label>
          <p> {order.spec_good_desc} </p>
        </div>

        {
          order.review_result == 'approved' && <>
            <hr className="dropdown-divider my-4" />
            <h4 className="card-title mb-3">{order.vendor.toUpperCase()} Details</h4>
            <AdminShipmentVendorDetails order={order} />
          </>
        }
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
          <label className="form-label">Address Line 1</label>
          <p> {order.shipper_addr || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Address Line 2</label>
          <p> {order.shipper_addr_2 || 'N/A'} </p>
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

      <hr className="dropdown-divider my-4" />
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
          <label className="form-label">Address Line 1</label>
          <p> {order.receiver_addr || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Address Line 2</label>
          <p> {order.receiver_addr_2 || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Contact Name</label>
          <p> {order.receiver_name || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">Phone Number</label>
          <p> {order.receiver_phone_no || 'N/A'} </p>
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
          <label className="form-label">HS Code</label>
          <p> {order.hs_code || 'N/A'} </p>
        </div>
        <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
          <label className="form-label">IOSS Number</label>
          <p> {order.ioss_no || 'N/A'} </p>
        </div>
      </div>

      <hr className="dropdown-divider my-4" />
      <h4 className="card-title mb-3">Quotation</h4>

      {
        order.credential_rating && <>
          <CredentialRating
            credentialRating={order.credential_rating}
          />
        </>
      }

      {
        order.credential_rating?.spot_quote?.quote_id ? <div className="row">
          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">Spot Quote ID</label>
            <p> {order.credential_rating.spot_quote.quote_id} </p>
          </div>
          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">Spot Quote Price</label>
            <p> {(order.credential_rating.rate?.total?.negotiatedAmount ?? 'N/A') + ' ' + (order.credential_rating.rate?.total?.negotiatedCurrency || '')} </p>
          </div>
          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
            <label className="form-label">Spot Quote Date / Valid Till</label>
            <p> {(order.credential_rating.spot_quote.quote_date || 'N/A') + ' / ' + (order.credential_rating.spot_quote.valid_till || 'N/A')} </p>
          </div>
        </div> : null
      }

      {order.status === "pending" ? <>
        <button
          className="btn btn-primary mr-2"
          onClick={() => { onRefreshQuotation(order) }}
        >
          Refresh Quotation
        </button>
      </> : null}

      <hr className="dropdown-divider my-4" />
      <h4 className="card-title mb-3">Admin Review</h4>
      {
        order.status === "pending" ?
          <AdminShipmentOrderReviewForm
            order={order}
            onSubmitReview={onSubmitReview}
          /> : order.status === "reviewed" ? <>
            <div className="row">
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Review Result</label>
                <p> {order.review_result} </p>
              </div>
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Review Reason</label>
                <p> {order.review_reason} </p>
              </div>
            </div>
          </> : <p>N/A</p>
      }
    </>
  );
}
export default AdminShipmentOrderDetails;
