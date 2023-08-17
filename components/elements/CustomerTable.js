import React from 'react';
import { Button, Pagination, Space, Table, Tag } from 'antd';

const CustomerTable = ({ pagination, customerList, onAction, onPageChange }) => {
  const columns = [
    {
      title: 'No.',
      key: 'acct_no',
      fixed: 'left',
      render: (_, record) => {
        return <>
          <a onClick={() => { onAction(record.acct_no) }}>{record.acct_no}</a>
        </>
      }
    },
    {
      title: 'Company',
      dataIndex: 'company',
      key: 'company',
    },
    {
      title: 'Open Acc Date',
      dataIndex: 'registered_at',
      key: 'registered_at',
    },
    {
      title: 'Manager',
      dataIndex: 'manager',
      key: 'manager',
      className: 'table-column-100',
    },
    {
      title: 'Payment Term',
      dataIndex: 'payment_term_in_days',
      key: 'address',
      className: 'table-column-150',
    },
    {
      title: 'Payment Schedule',
      dataIndex: 'payment_schedule',
      key: 'payment_schedule',
      className: 'table-column-200',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      className: 'table-column-100',
    },
    {
      title: 'Credit Limit',
      dataIndex: 'credit_limit',
      key: 'credit_limit',
      className: 'table-column-150',
    },
    {
      title: 'Discount',
      dataIndex: 'discount',
      key: 'discount',
    },
    {
      title: 'Contacts',
      dataIndex: 'contacts',
      key: 'contacts',
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
    },
    {
      title: 'Remarks',
      dataIndex: 'remarks',
      key: 'remarks',
      className: 'table-column-100',
    },
  ];

  let data = customerList.map((customer) => {
    return {
      ...customer,
      contacts: customer.contact_list?.map((contact) => {
        return [contact.contact_name, contact.email, contact.phone_no].filter((v) => v).join(" | ")
      }).join("\n"),
      address: customer.address ? (`${customer.address.line_1 ? `${customer.address.line_1}\n` : ``}`) + (`${customer.address.line_2 ? `${customer.address.line_2}\n` : ``}`) + (`${customer.address.line_3 ? `${customer.address.line_3}\n` : ``}`) + (`${customer.address.line_4 ? `${customer.address.line_4}\n` : ``}`) : ``
    }
  })

  return <>
    {
      pagination && <Pagination
        current={pagination.page}
        pageSize={pagination.size}
        total={pagination.total}
        onChange={onPageChange}
        showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
        showSizeChanger={false}
      />
    }
    <Table
      columns={columns}
      dataSource={data}
      scroll={{ x: true, y: 500 }}
      pagination={pagination ? false : {
        position: ['top', 'bottom'],
        showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
      }}
      style={{ paddingTop: "20px", paddingBottom: "20px" }}
    />
    {
      pagination && <Pagination
        current={pagination.page}
        pageSize={pagination.size}
        total={pagination.total}
        onChange={onPageChange}
        showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
        showSizeChanger={false}
      />
    }
  </>
};

export default CustomerTable;