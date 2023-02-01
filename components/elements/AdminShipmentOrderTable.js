import React from 'react';
import moment from 'moment';
import { useRouter } from 'next/router';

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
              <th>Shipper Company</th>
              <th>Status</th>
              <th>{'From -> To'}</th>
              <th>Billing Weight</th>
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
                  <td>{order.shipper_company_name}</td>
                  <td>{order.status}</td>
                  <td>{order.shipper_country_a2 + ' -> ' + order.receiver_country_a2}</td>
                  <td>{order.total_weight}</td>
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