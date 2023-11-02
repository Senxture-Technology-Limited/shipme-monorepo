import React from 'react';
import { Button, Pagination, Space, Table, Tag } from 'antd';

export default function BaseTable({ columns, data, pagination, onPageChange, onRowClick }) {
  return <>
    {
      !!pagination && <Pagination
        current={pagination.page}
        pageSize={pagination.size}
        total={pagination.total}
        onChange={onPageChange}
        showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
        showSizeChanger={false}
      />
    }
    <Table
      columns={columns}
      dataSource={data}
      scroll={{ x: true, y: 500 }}
      pagination={pagination == true ? {
        position: ['top', 'bottom'],
        showTotal: (total, range) => `${range[0]}-${range[1]} of ${total} items`,
      } : false}
      style={{ paddingTop: "20px", paddingBottom: "20px" }}
      onRow={(record, rowIndex) => {
        return {
          onClick: event => {
            if(!!onRowClick) onRowClick(record);
          }, // click row
          // You can also add other event handlers here...
        };
      }}
      rowClassName={!!onRowClick ? "cursor-pointer" : ""}
    />
    {
      pagination && <Pagination
        current={pagination.page}
        pageSize={pagination.size}
        total={pagination.total}
        onChange={onPageChange}
        showTotal={(total, range) => `${range[0]}-${range[1]} of ${total} items`}
        showSizeChanger={false}
      />
    }
  </>
};
