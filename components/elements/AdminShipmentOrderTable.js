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
              <th>Revenue</th>
              <th>Shipping Account</th>
              <th>Specific Good Description</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            {orderList?.map(({ id, order }) => (
              <>
                <tr>
                  <td>{moment(new Date(order.createdAt)).format('YYYY-MM-DD')}</td>
                  <td>{order.user?.acct_no}</td>
                  <td>{order.shipper_country_a2 + ' > ' + order.receiver_country_a2}</td>
                  <td>{order.billing_weight} {shipmentOrderService.getKgOrPounds(order)}</td>
                  <td>{order.price_amt && order.quotation_amt ? `${new BigNumber(order.price_amt).minus(new BigNumber(order.quotation_amt))} ${order.quotation_ccy}` : 'N/A'}</td>
                  <td>{order.credential_rating?.credential?.displayName}</td>
                  <td>{order.spec_good_desc}</td>
                  <td><a className="btn btn-primary" onClick={() => {
                    router.push({
                      pathname: '/admin/shipment-order/details',
                      query: { id: order.id },
                    })
                  }}>Details</a></td>
                </tr>
              </>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default AdminShipmentOrderTable;