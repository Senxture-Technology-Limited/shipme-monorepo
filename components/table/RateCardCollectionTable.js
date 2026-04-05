import React from 'react';
import BaseTable from './BaseTable';
import { vendorService } from '../../services/vendor.service';

export default function RateCardCollectionTable({ collectionList, pagination, actionColumnList, onRowClick, onPageChange }) {
  const vendorMap = vendorService.getVendorMap()
  const vendorServiceMap = vendorService.getVendorServiceMap()

  const columns = [
    ...(actionColumnList || []),
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      fixed: 'left',
    },
    {
      title: 'Collection Type',
      dataIndex: 'collection_type',
      key: 'collection_type',
      className: 'table-column-100',
    },
    {
      title: 'Vendor',
      dataIndex: 'vendor_display',
      key: 'vendor_display',
      className: 'table-column-100',
    },
    {
      title: 'Service',
      dataIndex: 'vendor_service_display',
      key: 'vendor_service_display',
    },
    {
      title: 'Delivery Type',
      dataIndex: 'delivery_type_display',
      key: 'delivery_type_display',
      className: 'table-column-150',
    },
    {
      title: 'Package Type',
      dataIndex: 'package_type_display',
      key: 'package_type_display',
      className: 'table-column-150',
    },
  ];

  let data = collectionList.map((collection) => {
    return {
      ...collection,
      vendor_display: vendorMap[collection.vendor],
      vendor_service_display: vendorServiceMap[`${collection.vendor};${collection.vendor_service}`],
      delivery_type_display: collection.delivery_type.toUpperCase(),
      package_type_display: collection.package_type || "Standard",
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
