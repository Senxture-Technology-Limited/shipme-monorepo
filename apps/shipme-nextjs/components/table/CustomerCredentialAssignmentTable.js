import React from 'react';
import BaseTable from './BaseTable';
import { VENDOR_MAP } from '../constants/vendor';

export default function CustomerCredentialAssignmentTable({ assignmentList, credentialList, pagination, actionColumnList, onRowClick, onPageChange }) {
  const credentialMap = credentialList.reduce((m, credential) => { m[credential.id] = credential; return m; }, {})

  const columns = [
    ...(actionColumnList || []),
    {
      title: 'Vendor',
      dataIndex: 'vendor_display',
      key: 'vendor_display',
    },
    {
      title: 'Account',
      dataIndex: 'account_no',
      key: 'account_no',
    },
    {
      title: 'Display Name',
      dataIndex: 'display_name',
      key: 'display_name',
    },
  ];

  let data = assignmentList?.map((assignment) => {
    const credential = credentialMap[assignment.credential_id];
    if (!credential) return {}

    return {
      ...credential,
      ...credential.attributes || [],
      vendor_display: VENDOR_MAP[credential.vendor || credential.attributes?.partner]?.name,
      id: assignment.id,
    }
  }) || []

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
