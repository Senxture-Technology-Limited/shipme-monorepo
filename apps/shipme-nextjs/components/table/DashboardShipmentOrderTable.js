import React, { useState } from 'react';
import { message } from 'antd';
import moment from 'moment';
import getConfig from "next/config";
import { shipmentOrderService } from "../../services/shipment.order.service";
import BaseTable from './BaseTable';
import { isTestnetEnv } from '../../utils/runtime';
import Confirm from '../elements/Confirm';

function DashboardShipmentOrderTable({ orderList, pagination, onPageChange, onDeleted }) {
  const [deletingId, setDeletingId] = useState(null)
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;
  const accountNoTitle = isTestnetEnv(env) ? "Acct No." : "Shipme Acct No.";

  const deleteOrder = async (event, record) => {
    event.preventDefault()
    event.stopPropagation()
    const confirmed = await Confirm({
      title: "Delete shipment order",
      content: record.vendor === "dhl"
        ? "This order will be removed from your list."
        : "This order will be removed from your list and your order will be cancelled.",
    })
    if (!confirmed) return
    setDeletingId(record.id)
    try {
      const res = await shipmentOrderService.remove(record.id, "user")
      if (!res || res.error) return
      message.success("Order cancelled")
      if (onDeleted) onDeleted()
    } catch (err) {
    } finally {
      setDeletingId(null)
    }
  }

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
          {isDraft ? null : <a className="btn btn-success ms-1" target="_blank" href={`/dashboard/order/create?id=${record.id}`}>RECALL</a>}
          {shipmentOrderService.canDelete({ status: record.order_status }) ? <button type="button" className="btn btn-danger ms-1" disabled={deletingId === record.id} onClick={(event) => deleteOrder(event, record)}>DELETE</button> : null}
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
      review_result: order.review_result,
      tracking_status: order.tracking_status,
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