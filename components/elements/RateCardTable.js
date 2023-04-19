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
    console.log(Number(a.weightRange), Number(b.weightRange), Number(a.weightRange) < Number(b.weightRange))
    return Number(a.weightRange) - Number(b.weightRange)
  })
  console.log(dataSource)

  return (
    <>
      <Table dataSource={dataSource} columns={columns} pagination={false} />
    </>
  );
};

export default RateCardTable;