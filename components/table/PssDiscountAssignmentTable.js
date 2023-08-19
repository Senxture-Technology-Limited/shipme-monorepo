import React from 'react';
import BaseTable from './BaseTable';
import { vendorService } from '../../services/vendor.service';
import BigNumber from 'bignumber.js';

export default function PssDiscountAssignmentTable({ discountAssignmentList, pagination, onRowClick, onPageChange }) {
  const vendorMap = vendorService.getVendorMap()

  const columns = [
    {
      title: 'Vendor',
      dataIndex: 'vendor_display',
      key: 'vendor_display',
    },
    {
      title: 'Zone/Country',
      dataIndex: 'to_code_type_display',
      key: 'to_code_type_display',
    },
    {
      title: 'Code',
      dataIndex: 'to_code',
      key: 'to_code',
    },
    {
      title: 'Percentage',
      dataIndex: 'discount_display',
      key: 'discount_display',
    },
  ];

  let data = discountAssignmentList.map((assignment) => {
    const segments = assignment.target_id?.split(';')
    const to_code_type = segments?.length > 0 ? segments[0] : 'N/A'
    const to_code = segments?.length > 1 ? segments[1] : 'N/A'

    return {
      ...assignment,
      vendor_display: vendorMap[assignment.vendor],
      to_code_type_display: to_code_type.toUpperCase(),
      to_code: to_code,
      discount_display: `${new BigNumber(assignment.discount).times(100).toNumber()}%`,
    }
  })

  return <>
    <BaseTable
      columns={columns}
      data={data}
      pagination={pagination}
      onPageChange={onPageChange}
      onRowClick={onRowClick}
    />
  </>
};
