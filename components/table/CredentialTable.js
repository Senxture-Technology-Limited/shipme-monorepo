import React from 'react';
import { MinusCircleOutlined } from '@ant-design/icons';
import BaseTable from './BaseTable';

const CredentialTable = ({ credentialList, pagination, onModify }) => {
  const columns = [
    { title: 'Vendor', key: 'vendor', dataIndex: 'vendor' },
    { title: 'Display Name', key: 'display_name', dataIndex: 'display_name' },
    { title: 'Account Number', key: 'account_no', dataIndex: 'account_no' },
    { title: 'Public', key: 'is_public', dataIndex: 'is_public' },
    { title: 'Blocked', key: 'blocked', dataIndex: 'blocked' },
    { title: 'Remarks', key: 'remarks', dataIndex: 'remarks' },
  ]
  const data = credentialList.map(data => data.credential)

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