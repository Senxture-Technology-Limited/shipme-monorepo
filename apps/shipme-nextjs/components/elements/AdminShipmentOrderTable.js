import React from 'react';
import moment from 'moment';
import { useRouter } from 'next/router';
import { shipmentOrderService } from "../../services/shipment.order.service";
import BaseTable from '../table/BaseTable';

const BigNumber = require('bignumber.js');

const AdminShipmentOrderTable = ({ orderList, pagination, onPageChange }) => {
  const columns = [
    { title: 'Create Time', key: 'create_time', dataIndex: 'create_time', className: 'table-column-125' },
    { title: 'User', key: 'user', dataIndex: 'user' },
    { title: 'Account No.', key: 'account_no', dataIndex: 'account_no', className: 'table-column-125' },
    { title: 'From > To', key: 'from_to', dataIndex: 'from_to', className: 'table-column-100' },
    { title: 'Billing Weight', key: 'billing_weight', dataIndex: 'billing_weight', className: 'table-column-125' },
    { title: 'Packages', key: 'total_packages', dataIndex: 'total_packages', className: 'table-column-100' },
    { title: 'Revenue', key: 'revenue', dataIndex: 'revenue' },
    { title: 'Shipping Account', key: 'shipping_account', dataIndex: 'shipping_account' },
    { title: 'Tracking No.', key: 'tracking_no', dataIndex: 'tracking_no' },
    { title: 'Tracking Status', key: 'tracking_status', render: (text, record) => record.tracking_status },
    {
      title: 'Details', key: 'details', render: (text, record) => <a className="btn btn-primary" href={`/admin/shipment-order/details?id=${record.id}`} target='_blank'>Details</a>,
    },
  ]
  const data = orderList.map(({ id, order }) => {
    return {
      id: order.id,
      create_time: moment(new Date(order.createdAt)).format('YYYY-MM-DD'),
      user: order.user?.acct_no,
      account_no: order.shipme_acct_no || 'N/A',
      from_to: order.shipper_country_a2 + ' > ' + order.receiver_country_a2,
      billing_weight: order.billing_weight ? order.billing_weight + ' KG' : 'N/A',
      total_packages: order.packages?.reduce((sum, pkg) => sum.plus(pkg.quantity), new BigNumber(0))?.toNumber(),
      revenue: order.revenue_in_price_ccy && order.price_ccy ? `${order.revenue_in_price_ccy} ${order.price_ccy}` : 'N/A',
      shipping_account: order.credential_rating?.credential?.display_name
        ? order.credential_rating.credential.display_name + (order.credential_rating?.channel ? " (" + order.credential_rating?.channel?.code + ")" : "")
        : "N/A",
      tracking_no: order.track_no || "N/A",
      tracking_status: shipmentOrderService.getTrackingStatusDisplayName(order),
      details: <a className="btn btn-primary" onClick={() => {
        window.open(`/admin/shipment-order/details?id=${order.id}`, '_blank')
      }}>Details</a>
    }
  })


  return (
    <>
      <BaseTable
        columns={columns}
        data={data}
        pagination={pagination}
        onPageChange={onPageChange}
        scroll={{ x: true }}
        sticky={{ offsetHeader: 50 }}
      />
    </>
  );
};

export default AdminShipmentOrderTable;