import React from 'react';
import { CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import BaseTable from './BaseTable';
import { Switch } from 'antd';

const CredentialTable = ({ credentialList, pagination, onModify }) => {
  const columns = [
    { title: 'Vendor', key: 'vendor', dataIndex: 'vendor' },
    { title: 'Display Name', key: 'display_name', dataIndex: 'display_name' },
    { title: 'Account Number', key: 'account_no', dataIndex: 'account_no' },
    { title: 'Public', key: 'is_public', render: (text, record) => <Switch checked={record.is_public} /> },
    { title: 'Blocked', key: 'blocked', render: (text, record) => <Switch checked={record.blocked} /> },
    { title: 'Remarks', key: 'remarks', dataIndex: 'remarks' },
  ]
  const data = credentialList.map(data => { return { ...data.credential, id: data.id } })

  return <>
    <BaseTable
      columns={columns}
      data={data}
      pagination={false}
      // onPageChange={onPageChange}
      onRowClick={onModify}
    />
  </>
};

export default CredentialTable;