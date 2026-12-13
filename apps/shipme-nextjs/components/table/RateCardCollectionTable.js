import React from 'react';
import { Button, Space, Tag } from 'antd';
import BaseTable from './BaseTable';
import { vendorService } from '../../services/vendor.service';

export default function RateCardCollectionTable({ collectionList, pagination, actionColumnList, onRowClick, onPageChange, rowSelection, getManageHref }) {
  const vendorMap = vendorService.getVendorMap()
  const vendorServiceMap = vendorService.getVendorServiceMap()

  const columns = [
    ...(actionColumnList || []),
    {
      title: 'Rate Card',
      dataIndex: 'name',
      key: 'name',
      fixed: 'left',
      render: (name, record) => getRateCardDisplayName(name, record, vendorServiceMap),
    },
    {
      title: 'Rate Cards',
      dataIndex: 'rate_card_group_member_count',
      key: 'rate_card_group_member_count',
      className: 'table-column-125',
      render: (value) => {
        const count = value ?? 1
        return `${count} rate card${count === 1 ? '' : 's'}`
      },
    },
    {
      title: 'Includes',
      key: 'rate_card_collection_list',
      render: (_, record) => renderServiceTableTags(record.rate_card_collection_list || [record], vendorMap, vendorServiceMap),
    },
    {
      title: 'Visibility',
      dataIndex: 'public',
      key: 'public',
      className: 'table-column-100',
      render: (value) => value ? <Tag color="green">Public</Tag> : <Tag>Private</Tag>,
    },
    {
      title: 'Status',
      dataIndex: 'is_draft',
      key: 'is_draft',
      className: 'table-column-100',
      render: (value) => value
        ? <Tag color="orange">Drafting</Tag>
        : <Tag color="green">Live</Tag>,
    },
    {
      title: '',
      key: 'action',
      fixed: 'right',
      className: 'table-column-100',
      render: (_, record) => {
        const manageHref = getManageHref?.(record)
        return (
          <Button
            size="small"
            href={manageHref}
            target={manageHref ? "_blank" : undefined}
            rel={manageHref ? "noopener noreferrer" : undefined}
            onClick={(event) => {
              event.stopPropagation()
              if (!manageHref && !!onRowClick) onRowClick(record)
            }}
          >
            Manage
          </Button>
        )
      },
    },
  ];

  let data = collectionList.map((collection) => {
    return {
      ...collection,
      rate_card_group_member_count: collection.rate_card_group_member_count ?? 1,
      rate_card_collection_list: collection.rate_card_collection_list || [collection],
    }
  })

  return <>
    <BaseTable
      columns={columns}
      data={data}
      pagination={pagination}
      onPageChange={onPageChange}
      onRowClick={onRowClick}
      rowKey={(record) => record.rate_card_group_id || record.collection_id}
      rowSelection={rowSelection}
    />
  </>
};

function renderServiceTableTags(serviceTableList, vendorMap, vendorServiceMap) {
  const visibleServiceTableList = serviceTableList.slice(0, 3)
  const hiddenCount = serviceTableList.length - visibleServiceTableList.length

  return (
    <Space wrap>
      {
        visibleServiceTableList.map((collection) => (
          <Tag key={collection.collection_id}>
            {getServiceTableDisplayName(collection, vendorMap, vendorServiceMap)}
            {collection.collection_type ? ` · ${String(collection.collection_type).toUpperCase()}` : ""}
          </Tag>
        ))
      }
      {hiddenCount > 0 && <Tag>+{hiddenCount} more</Tag>}
    </Space>
  )
}

function formatServiceTableLabel(collection, vendorMap, vendorServiceMap) {
  const vendorName = vendorMap[collection.vendor] || collection.vendor || "N/A"
  const serviceName = vendorServiceMap[`${collection.vendor};${collection.vendor_service}`] || collection.vendor_service || "N/A"
  const deliveryType = collection.delivery_type?.toUpperCase() || "N/A"
  return `${vendorName} / ${serviceName} / ${deliveryType}`
}

function getServiceTableDisplayName(collection, vendorMap, vendorServiceMap) {
  if (collection.name?.trim()) return collection.name.trim()
  return formatServiceTableLabel(collection, vendorMap, vendorServiceMap)
}

function getRateCardDisplayName(name, record, vendorServiceMap) {
  if (name?.trim()) return name
  const collection = record.rate_card_collection_list?.[0] || record
  const serviceName = vendorServiceMap[`${collection.vendor};${collection.vendor_service}`] || collection.vendor_service || "N/A"
  const deliveryType = collection.delivery_type?.toUpperCase() || "N/A"
  const packageType = collection.package_type || "General"
  return `${deliveryType} | ${serviceName} (${packageType})`
}
