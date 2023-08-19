import React from 'react';
import BaseTable from './BaseTable';

const CustomerTable = ({ pagination, customerList, onPageChange, onRowClick }) => {
  const columns = [
    {
      title: 'No.',
      key: 'acct_no',
      dataIndex: 'acct_no',
      fixed: 'left',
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
      dataIndex: 'contacts_str',
      key: 'contacts_str',
    },
    {
      title: 'Address',
      dataIndex: 'address_str',
      key: 'address_str',
    },
    {
      title: 'Remarks',
      dataIndex: 'remarks',
      key: 'remarks',
      className: 'table-column-100',
    },
  ];

  console.log(customerList)
  let data = customerList.map((customer) => {
    return {
      ...customer,
      contacts_str: customer.contact_list?.map((contact) => {
        return [contact.contact_name, contact.email, contact.phone_no].filter((v) => v).join(" | ")
      }).join("\n"),
      address_str: customer.address ? (`${customer.address.line_1 ? `${customer.address.line_1}\n` : ``}`) + (`${customer.address.line_2 ? `${customer.address.line_2}\n` : ``}`) + (`${customer.address.line_3 ? `${customer.address.line_3}\n` : ``}`) + (`${customer.address.line_4 ? `${customer.address.line_4}\n` : ``}`) : ``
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

export default CustomerTable;