import React from 'react';
import moment from 'moment';
import BaseTable from '../table/BaseTable';

const QuotationHistoryTable = ({ quotationHistoryList, pagination, onPageChange, onRowClick }) => {
  const columns = [
    { title: 'Create Time', key: 'create_time', dataIndex: 'create_time', className: 'table-column-125' },
    { title: 'Customer', key: 'customer', dataIndex: 'customer' },
    { title: 'From > To', key: 'from_to', dataIndex: 'from_to', className: 'table-column-100' },
    { title: 'Billable Weight', key: 'billable_weight', dataIndex: 'billable_weight', className: 'table-column-125' },
  ]
  const data = quotationHistoryList.map((history) => {
    const result = history.result || []
    let billableWeight = 0
    if (result.length > 0) {
      billableWeight = result[0].weight?.billable
    }

    return {
      id: history.id,
      create_time: moment(new Date(history.createdAt)).format('YYYY-MM-DD'),
      customer: history.customer_no,
      from_to: history.request.from.country_a2 + ' > ' + history.request.to.country_a2,
      billable_weight: billableWeight + ' KG',
      result: result,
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