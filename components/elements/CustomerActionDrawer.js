import React from 'react';
import { Button, Space, Table, Tag } from 'antd';

const CustomerTable = ({ customerList, onAction }) => {
  const columns = [
    {
      title: 'No.',
      key: 'acct_no',
      fixed: 'left',
      render: (_, record) => {
        return <>
          <a onClick={() => {onAction(record.acct_no)}}>{record.acct_no}</a>
        </>
      }
    },
    {
      title: 'Company',
      dataIndex: 'company',
      key: 'company',
    },
    {
      title: 'Address',
      dataIndex: 'address',
      key: 'address',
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
    },
    {
      title: 'Payment term',
      dataIndex: 'payment_term_in_days',
      key: 'address',
    },
    {
      title: 'Payment Schedule',
      dataIndex: 'payment_schedule',
      key: 'payment_schedule',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
    },
    {
      title: 'Credit Limit',
      dataIndex: 'credit_limit',
      key: 'credit_limit',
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
    },
  ];

  const data = [
    {
      manager: "godwin",
      acct_no: "00A175",
      company: "Testing Company 2",
      registered_at: "2023-08-12T14:00:00Z",
      payment_term_in_days: 30,
      contacts: "Mr. E | testing@gmail.com\nWho Am I | 98765432",
      address: "address\naddress_2\naddress_3",
      status: "WIN",
      remarks: "I am remarks",
      payment_schedule: "Aug 1, 2",
      by_acc: "idk",
      credit_limit: "30萬"
    },
    {
      manager: "godwin",
      acct_no: "00A175",
      company: "Testing Company 2",
      registered_at: "2023-08-12T14:00:00Z",
      payment_term_in_days: 30,
      contacts: "Mr. E | testing@gmail.com\nWho Am I | 98765432",
      address: "address\naddress_2\naddress_3",
      status: "WIN",
      remarks: "I am remarks",
      payment_schedule: "Aug 1, 2",
      by_acc: "idk",
      credit_limit: "30萬"
    },
    {
      manager: "godwin",
      acct_no: "00A175",
      company: "Testing Company 2",
      registered_at: "2023-08-12T14:00:00Z",
      payment_term_in_days: 30,
      contacts: "Mr. E | testing@gmail.com\nWho Am I | 98765432",
      address: "address\naddress_2\naddress_3",
      status: "WIN",
      remarks: "I am remarks",
      payment_schedule: "Aug 1, 2",
      by_acc: "idk",
      credit_limit: "30萬"
    },
  ];

  return <Table columns={columns} dataSource={data} scroll={{ x: true }} />
};

export default CustomerTable;