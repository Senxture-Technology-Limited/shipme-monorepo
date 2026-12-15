import React from 'react';
import BaseTable from './BaseTable';
import { Switch } from 'antd';
import { VENDOR_MAP } from '../constants/vendor';

const CredentialTable = ({ credentialList, pagination, onModify, onPageChange }) => {
  const columns = [
    { title: 'Priority', key: 'priority', dataIndex: 'priority' },
    { title: 'Partner', key: 'partner', render: (text, record) => { return VENDOR_MAP[record.partner]?.name } },
    { title: 'Version', key: 'partner_version', render: (text, record) => { return VENDOR_MAP[record.partner]?.api_version_map[record.partner_version] } },
    { title: 'Display Name', key: 'display_name', dataIndex: 'display_name' },
    { title: 'Account Number', key: 'account_no', dataIndex: 'account_no', className: 'table-column-125', },
    { title: 'Public', key: 'is_public', render: (text, record) => <Switch checked={record.is_public} /> },
    { title: 'Blocked', key: 'blocked', render: (text, record) => <Switch checked={record.blocked} /> },
    { title: 'W/O Discount', key: 'is_without_discount', render: (text, record) => <Switch checked={record.is_without_discount} />, className: 'table-column-100', },
    { title: 'Spot Quote', key: 'is_spot_quote', render: (text, record) => record.partner === 'fedex' ? <Switch checked={record.is_spot_quote} /> : null, className: 'table-column-100', },
    {
      title: 'Default', key: 'default', render: (text, record) => {
        return <>
          Freight Collect <Switch checked={record.is_freight_collect} /> <br />
          Third Party <Switch checked={record.is_third_party} /> <br />
          KLD Pickup <Switch checked={record.is_kld_default} /> <br />
          K5 Pickup <Switch checked={record.is_k5_default} /> <br />
        </>
      }, className: 'table-column-125',
    },
    { title: 'Remarks', key: 'remarks', dataIndex: 'remarks' },
  ]
  const data = credentialList.map(data => { return { ...data.credential, id: data.id } })

  return <>
    <BaseTable
      columns={columns}
      data={data}
      pagination={pagination}
      onPageChange={onPageChange}
      onRowClick={onModify}
    />
  </>
};

export default CredentialTable;