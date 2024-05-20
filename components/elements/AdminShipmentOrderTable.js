import React from 'react';
import moment from 'moment';
import { useRouter } from 'next/router';
import { shipmentOrderService } from "../../services/shipment.order.service";

const BigNumber = require('bignumber.js');

const AdminShipmentOrderTable = ({ orderList }) => {
  const router = useRouter();

  return (
    <>
      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              <th>Create Time</th>
              <th>User</th>
              <th>{'From > To'}</th>
              <th>Billing Weight</th>
              <th>Total Packages</th>
              <th>Revenue</th>
              <th>Shipping Account</th>
              <th>Tracking Number</th>
              <th>Tracking Status</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {orderList?.map(({ id, order }) => {
              console.log("OMG", order)
              return <>
                <tr>
                  <td>{moment(new Date(order.createdAt)).format('YYYY-MM-DD')}</td>
                  <td>{order.user?.acct_no}</td>
                  <td>{order.shipper_country_a2 + ' > ' + order.receiver_country_a2}</td>
                  <td>{order.billing_weight} {shipmentOrderService.getKgOrPounds(order)}</td>
                  <td>{order.packages?.reduce((sum, pkg) => sum.plus(pkg.quantity), new BigNumber(0))?.toNumber()}</td>
                  <td>{order.revenue_in_price_ccy && order.price_ccy ? `${order.revenue_in_price_ccy} ${order.price_ccy}` : 'N/A'}</td>
                  <td>{order.credential_rating?.credential?.display_name}{order.credential_rating?.channel ? " (" + order.credential_rating?.channel?.code + ")" : ""}</td>
                  <td>{order.track_no || "N/A"}</td>
                  <td>{shipmentOrderService.getTrackingStatusDisplayName(order)}</td>

                  <td><a className="btn btn-primary" onClick={() => {
                    window.open(`/admin/shipment-order/details?id=${order.id}`, '_blank')
                  }}>Details</a></td>
                </tr>
              </>
            })}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default AdminShipmentOrderTable;