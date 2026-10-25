import React from 'react';
import moment from 'moment';
import getConfig from "next/config";
import { shipmentOrderService } from "../../services/shipment.order.service";
import BaseTable from './BaseTable';
import { isTestnetEnv } from '../../utils/runtime';

function DashboardShipmentOrderTable({ orderList, pagination, onPageChange }) {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;
  const accountNoTitle = isTestnetEnv(env) ? "Acct No." : "Shipme Acct No.";

  const columns = [
    { title: accountNoTitle, key: 'customer_no', dataIndex: 'customer_no', className: 'table-column-125' },
    { title: 'Shipment ID', key: 'track_no', dataIndex: 'track_no' },
    { title: 'Date', key: 'date', dataIndex: 'date', className: 'table-column-100' },
    { title: 'From > To', key: 'from_to', dataIndex: 'from_to', className: 'table-column-100' },
    { title: 'Specific Good Description', key: 'spec_good_desc', dataIndex: 'spec_good_desc', className: 'table-column-125' },
    { title: 'Status', key: 'status', dataIndex: 'status', className: 'table-column-100' },
    { title: 'Tracking', key: 'tracking', dataIndex: 'tracking' },
    {
      title: 'Action', key: 'action', render: (text, record) => {
        const isDraft = record.order_status === "draft"
        return <>
          <a className="btn btn-primary" target="_blank" href={`/dashboard/order/details?id=${record.id}`}>{isDraft ? "CONTINUE" : "DETAILS"}</a>
          {isDraft ? null : <a className="btn btn-success" target="_blank" href={`/dashboard/order/create?id=${record.id}`}>RECALL</a>}
        </>
      }
    },
  ]
  const data = orderList.map(({ id, order }) => {
    const max = 25
    let spec_good_desc = order?.spec_good_desc || ""
    if (spec_good_desc.length > max) spec_good_desc = order.spec_good_desc.substring(0, max) + "..."

    return {
      id: order.id,
      customer_no: order.shipme_acct_no,
      track_no: order.track_no,
      date: moment(order.createdAt).format("YYYY-MM-DD HH:mm:ss"),
      from_to: `${order.shipper_country_a2} > ${order.receiver_country_a2}`,
      spec_good_desc: spec_good_desc,
      status: shipmentOrderService.getStatusDisplayName(order),
      order_status: order.status,
      tracking: shipmentOrderService.getTrackingStatusDisplayName(order),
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
        sticky={{ offsetHeader: 85 }}
      />
    </>
  );
};

export default DashboardShipmentOrderTable;