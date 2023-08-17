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
  dataSource = dataSource.sort((a, b) => {
    return Number(a.weightRange) - Number(b.weightRange)
  })

  return (
    <>
      <Table dataSource={dataSource} columns={columns} pagination={false} scroll={{ x: true, y: 500 }}/>
    </>
  );
};

export default RateCardTable;