import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Empty, InputNumber, Space, Table, Typography, message } from 'antd';

const { Text } = Typography;

const RateCardTable = ({ rateCard, editable, onSavePriceUpdates }) => {
  const [priceChangeMap, setPriceChangeMap] = useState({})
  const zoneColumnList = rateCard.zoneColumnList || [];
  const countryColumnList = rateCard.countryColumnList || rateCard.columnList || [];
  const changedPriceList = useMemo(() => {
    return Object.values(priceChangeMap)
  }, [priceChangeMap])

  useEffect(() => {
    setPriceChangeMap({})
  }, [rateCard])

  const destinationColumn = (column) => {
    return {
      title: column.toUpperCase(),
      dataIndex: column,
      key: column,
      align: 'right',
      render: (value, record) => {
        if (!editable) return formatPrice(value, rateCard.currency)
        const id = record._rateCardIdMap?.[column]
        if (!id) return formatPrice(value, rateCard.currency)
        const changedPrice = priceChangeMap[id]?.price_amt
        const displayValue = changedPrice == null ? value : changedPrice

        return (
          <InputNumber
            min={0.01}
            precision={2}
            value={displayValue}
            onChange={(nextValue) => {
              setPriceChangeMap((current) => {
                const next = { ...current }
                if (nextValue == null || Number(nextValue) === Number(value)) {
                  delete next[id]
                } else {
                  next[id] = { id: id, price_amt: nextValue }
                }
                return next
              })
            }}
            style={{
              width: 110,
              background: priceChangeMap[id] ? '#fff7e6' : undefined,
            }}
          />
        )
      },
    }
  }

  const columns = [
    {
      title: 'Weight',
      dataIndex: 'weightRange',
      key: 'weightRange',
      rowScope: 'row',
      fixed: 'left',
      width: 140,
      render: (value) => <Text strong>{formatWeightRange(value, rateCard.weightUnit)}</Text>,
    },
    ...buildDestinationColumnGroups({ zoneColumnList, countryColumnList, destinationColumn }),
  ];

  const dataSource = [...(rateCard.rowList || [])].sort(sortWeightRows)

  if (dataSource.length <= 0) {
    return <Empty description="No rates found for this collection" />
  }

  return (
    <>
      {
        editable && (
          <Alert
            type="warning"
            showIcon
            message="Editing prices here updates this live rate card."
            description="Customers assigned to this rate card, and public matching that uses it, will use the new prices after saving."
            style={{ marginBottom: 12 }}
          />
        )
      }
      {
        editable && (
          <Space style={{ marginBottom: 12 }}>
            <Button
              type="primary"
              disabled={changedPriceList.length <= 0}
              onClick={async () => {
                await onSavePriceUpdates(changedPriceList)
                setPriceChangeMap({})
                message.success('Rate prices updated')
              }}
            >
              Save Price Changes
            </Button>
            <Button
              disabled={changedPriceList.length <= 0}
              onClick={() => setPriceChangeMap({})}
            >
              Cancel
            </Button>
            <Text type="secondary">
              {changedPriceList.length} changed
            </Text>
          </Space>
        )
      }
      <Table
        dataSource={dataSource}
        columns={columns}
        pagination={false}
        scroll={{ x: true, y: 500 }}
        rowKey="key"
        size="middle"
      />
    </>
  );
};

export default RateCardTable;

function buildDestinationColumnGroups({ zoneColumnList, countryColumnList, destinationColumn }) {
  const groups = []
  if (zoneColumnList.length > 0) {
    groups.push({
      title: 'Zones',
      children: zoneColumnList.map(destinationColumn),
    })
  }
  if (countryColumnList.length > 0) {
    groups.push({
      title: 'Countries',
      children: countryColumnList.map(destinationColumn),
    })
  }
  return groups
}

function sortWeightRows(a, b) {
  const aFrom = Number.isFinite(a._weightFrom) ? a._weightFrom : Number.MAX_VALUE
  const bFrom = Number.isFinite(b._weightFrom) ? b._weightFrom : Number.MAX_VALUE
  if (aFrom !== bFrom) return aFrom - bFrom

  const aTill = Number.isFinite(a._weightTill) ? a._weightTill : Number.MAX_VALUE
  const bTill = Number.isFinite(b._weightTill) ? b._weightTill : Number.MAX_VALUE
  return aTill - bTill
}

function formatWeightRange(weightRange, weightUnit) {
  const unit = weightUnit || 'KGS'
  if (!weightRange) return '-'
  if (`${weightRange}`.startsWith('>')) return `> ${`${weightRange}`.replace('>', '')} ${unit}`
  if (`${weightRange}`.includes('-')) return `${`${weightRange}`.replace('-', ' - ')} ${unit}`
  return `${weightRange} ${unit}`
}

function formatPrice(value, currency) {
  if (value == null || value === '') return <Text type="secondary">-</Text>

  const number = Number(value)
  const formattedValue = Number.isNaN(number)
    ? value
    : number.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const symbol = getCurrencySymbol(currency)

  return <Text>{symbol}{formattedValue}</Text>
}

function getCurrencySymbol(currency) {
  switch (currency) {
    case 'HKD':
      return 'HK$'
    case 'USD':
      return 'US$'
    default:
      return currency ? `${currency} ` : ''
  }
}
