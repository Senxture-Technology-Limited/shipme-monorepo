import React from 'react';
import { Table } from 'antd';


const RateCardTable = ({ rateCard }) => {
  const columns = [
    {
      title: 'Weight',
      dataIndex: 'weightRange',
      key: 'weightRange',
      rowScope: 'row',
    },
    ...rateCard.columnList.map((column) => {
      return {
        title: column.toUpperCase(),
        dataIndex: column,
        key: column,
      }
    })
  ];

  const dataSource = rateCard.rowList;

  return (
    <>
      <Table dataSource={dataSource} columns={columns} pagination={false} />
    </>
  );
};

export default RateCardTable;