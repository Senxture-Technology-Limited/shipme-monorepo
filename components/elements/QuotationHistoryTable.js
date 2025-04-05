import React from 'react';
import moment from 'moment';
import BaseTable from '../table/BaseTable';
import { VENDOR_MAP } from '../constants/vendor';

const QuotationHistoryTable = ({ quotationHistoryList, pagination, onPageChange, onRowClick }) => {
  const columns = [
    { title: 'Create Time', key: 'create_time', dataIndex: 'create_time', className: 'table-column-125' },
    { title: 'From > To', key: 'from_to', dataIndex: 'from_to', className: 'table-column-100' },
    { title: 'Billable Weight', key: 'billable_weight', dataIndex: 'billable_weight', className: 'table-column-125' },
    { title: 'Vendor', key: 'vendor', dataIndex: 'vendor', className: 'table-column-100' },
    { title: 'Service', key: 'service', dataIndex: 'service', className: 'table-column-100' },
    { title: 'Rating (Negotiated)', key: 'rating', dataIndex: 'rating', className: 'table-column-150' },
  ]
  console.log("OMG quotationHistoryList", quotationHistoryList)
  const data = quotationHistoryList.map((history) => {
    const result = history.result || {}
    let billableWeight = result?.weight?.billable || 0

    const ratingTotal = history.credential_rating?.rate?.total || {}
    const rating = !!ratingTotal.negotiatedCurrency && !!ratingTotal.negotiatedAmount ? `${ratingTotal?.negotiatedAmount} ${ratingTotal.negotiatedCurrency}` : 'N/A'
console.log("OMG", result?.service?.vendor, VENDOR_MAP[result?.service?.vendor])
    return {
      id: history.id,
      create_time: moment(new Date(history.createdAt)).format('YYYY-MM-DD'),
      customer: history.customer_no,
      from_to: history.request.from.country_a2 + ' > ' + history.request.to.country_a2,
      billable_weight: billableWeight + ' KG',
      vendor: result?.service?.vendor,
      service: (VENDOR_MAP[result?.service?.vendor] || {}).service_map[result?.service?.service]?.name,
      rating: rating,

      result: result,
      credential_rating: history.credential_rating,
    }
  })


  return (
    <>
      <BaseTable
        columns={columns}
        data={data}
        pagination={pagination}
        onPageChange={onPageChange}
        onRowClick={onRowClick}
      />
    </>
  );
};

export default QuotationHistoryTable;