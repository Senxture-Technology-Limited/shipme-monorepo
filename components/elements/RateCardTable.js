import React from 'react';
import countries from "countries-list";
import { Table } from 'antd';


const RateCardTable = ({ rateCard }) => {
  const columns = [
    {
      title: 'Weight',
      dataIndex: 'weightRange',
      key: 'weightRange',
      rowScope: 'row',
    },
    ...rateCard.countryAlpha2List.map((countryAlpha2) => {
      return {
        title: `${countryAlpha2} - ${countries.countries[countryAlpha2]?.name}`,
        dataIndex: countryAlpha2,
        key: countryAlpha2,
      }
    })
  ];

  const dataSource = rateCard.rateList;

  return (
    <>
      <Table dataSource={dataSource} columns={columns} pagination={false} />
    </>
  );
};

export default RateCardTable;