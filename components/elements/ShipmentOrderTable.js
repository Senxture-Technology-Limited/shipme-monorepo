import React from 'react';

const ShipmentOrderTable = ({ orderList, onModify }) => {
  return (
    <>
      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              <th>User</th>
              <th>User Company Name</th>
              <th>Status</th>
              <th>From</th>
              <th>To</th>
              <th>Billing Weight</th>
              <th>Specific Good Description</th>
              <th>Remarks</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {orderList?.map(({ id, order }) => (
              <>
                <tr>
                  <td>{order.user}</td>
                  <td>{order.shipper_company_name}</td>
                  <td>{order.status}</td>
                  <td>{order.shipper_country_a2}</td>
                  <td>{order.receiver_country_a2}</td>
                  <td>{order.billing_weight}</td>
                  <td>{order.spec_good_desc}</td>
                  <td>{order.remarks}</td>
                  <td><a className="btn btn-primary" onClick={() => { onModify({ ...credential, id: id }) }}>Modify</a></td>
                </tr>
              </>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default ShipmentOrderTable;