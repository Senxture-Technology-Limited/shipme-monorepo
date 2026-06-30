import { useEffect, useState } from "react";
import { Alert, Button, Descriptions, Drawer, Select, Space, Table, Tabs, Tag, Typography } from "antd";
import rateCardClient from "../../helpers/rate-card-client";
import RateCardTable from "../elements/RateCardTable";
import RateCardCreateOrUpdateForm from "../form/RateCardCreateOrUpdateForm";
import { vendorService } from "../../services/vendor.service";
import { rateCardService } from "../../services/rate.card.service";

const { Text } = Typography;
const { Option } = Select;

export default function RateCardCollectionDrawer({ collection, open, onClose, onUpdate }) {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const vendorMap = vendorService.getVendorMap();
  const [rateCard, setRateCard] = useState(null)
  const [selectedCollectionId, setSelectedCollectionId] = useState(null)
  const [activeTabKey, setActiveTabKey] = useState("service-tables")
  const serviceTableList = collection?.rate_card_collection_list || (collection ? [collection] : [])
  const selectedCollection = serviceTableList.find((item) => item.collection_id === selectedCollectionId) || serviceTableList[0] || collection

  async function refresh(rateCollection) {
    if (!rateCollection) {
      setRateCard(null)
      return
    }
    let rateList = await rateCardClient.listAllRateCardByCollectionId(rateCollection.collection_id, 'admin')
    setRateCard(parseRateListToRateCard(rateList))
  }

  async function savePriceUpdates(updates) {
    await rateCardService.updatePrices({ updates })
    await refresh(selectedCollection)
  }

  useEffect(() => {
    setSelectedCollectionId(serviceTableList[0]?.collection_id || null)
  }, [collection])

  useEffect(() => {
    refresh(selectedCollection)
  }, [selectedCollection?.collection_id])

  return (
    <>
      <Drawer
        title={collection?.name}
        placement="right"
        onClose={() => {
          onClose()
        }}
        open={open}
        width="75%"
      >
        <Tabs
          activeKey={activeTabKey}
          onChange={setActiveTabKey}
          items={[
            {
              key: "overview",
              label: "Overview",
              children: renderOverview({ collection, selectedCollection, rateCard, serviceTableList, vendorMap, vendorServiceMap }),
            },
            {
              key: "service-tables",
              label: "Service Tables",
              children: renderServiceTableList({
                serviceTableList,
                selectedCollectionId,
                setSelectedCollectionId,
                setActiveTabKey,
                vendorMap,
                vendorServiceMap,
              }),
            },
            {
              key: "rates",
              label: "Rates",
              children: (
                <>
                  {renderServiceTableSelect({ serviceTableList, selectedCollectionId, setSelectedCollectionId, vendorServiceMap })}
                  {!!rateCard && <RateCardTable rateCard={rateCard} editable onSavePriceUpdates={savePriceUpdates} />}
                </>
              ),
            },
            {
              key: "update",
              label: "Upload New Version",
              children: (
                <>
                  {renderServiceTableSelect({ serviceTableList, selectedCollectionId, setSelectedCollectionId, vendorServiceMap })}
                  <Alert
                    type="warning"
                    showIcon
                    message="Uploading a CSV replaces every rate row in the selected service table."
                    description="This is where you manage vendor, service, delivery type, package type, and the latest uploaded version for the selected service table."
                    style={{ marginBottom: 16 }}
                  />
                  {
                    selectedCollection && <RateCardCreateOrUpdateForm
                      collection={selectedCollection}
                      vendorServiceMap={vendorServiceMap}
                      submitLabel="Replace Existing Rates"
                      onSubmit={(resp) => { onUpdate() }}
                    />
                  }
                </>
              ),
            },
          ]}
        />
      </Drawer >
    </>
  )
}

function renderOverview({ collection, selectedCollection, rateCard, serviceTableList, vendorMap, vendorServiceMap }) {
  const labelStyle = { width: 160, fontWeight: 600 }

  return (
    <>
      <Descriptions
        title="Summary"
        layout="horizontal"
        bordered
        column={2}
        labelStyle={labelStyle}
        style={{ marginBottom: 16 }}
      >
        <Descriptions.Item label="Rate Card">{collection?.name || 'N/A'}</Descriptions.Item>
        <Descriptions.Item label="Rate Rows">{rateCard?.recordCount || 0}</Descriptions.Item>
        <Descriptions.Item label="Destinations">{rateCard?.destinationCount || 0}</Descriptions.Item>
        <Descriptions.Item label="Service Tables">{serviceTableList.length}</Descriptions.Item>
        <Descriptions.Item label="Selected Table">{formatServiceTableLabel(selectedCollection, vendorServiceMap)}</Descriptions.Item>
        <Descriptions.Item label="Weight Range">{rateCard?.weightRangeLabel || "N/A"}</Descriptions.Item>
        <Descriptions.Item label="Currency">{rateCard?.currency || "N/A"}</Descriptions.Item>
      </Descriptions>

      <Descriptions
        title="Rate Card Details"
        layout="horizontal"
        bordered
        column={2}
        labelStyle={labelStyle}
        style={{ marginBottom: 16 }}
      >
        <Descriptions.Item label="Type">Aggregate rate card</Descriptions.Item>
        <Descriptions.Item label="Visibility">
          {collection?.public ? <Tag color="green">Public</Tag> : <Tag>Private</Tag>}
        </Descriptions.Item>
      </Descriptions>

      {renderServiceTableSummary({ serviceTableList, vendorMap, vendorServiceMap })}

      <Text type="secondary" style={{ display: "block", marginTop: 16 }}>
        Existing service-level records are shown as aggregate rate cards with one service table. Future merged cards can contain multiple service tables.
      </Text>
    </>
  )
}

function renderServiceTableList({ serviceTableList, selectedCollectionId, setSelectedCollectionId, setActiveTabKey, vendorMap, vendorServiceMap }) {
  const columns = [
    {
      title: 'Vendor',
      dataIndex: 'vendor',
      key: 'vendor',
      render: (value) => vendorMap?.[value] || value || 'N/A',
    },
    {
      title: 'Service',
      dataIndex: 'vendor_service',
      key: 'vendor_service',
      render: (_, collection) => formatServiceName(collection, vendorServiceMap),
    },
    {
      title: 'Delivery',
      dataIndex: 'delivery_type',
      key: 'delivery_type',
      render: (value) => value?.toUpperCase() || 'N/A',
    },
    {
      title: 'Type',
      dataIndex: 'collection_type',
      key: 'collection_type',
      render: (value) => value?.toUpperCase() || 'N/A',
    },
    {
      title: 'Package',
      dataIndex: 'package_type',
      key: 'package_type',
      render: (value) => value || 'Standard',
    },
    {
      title: '',
      key: 'action',
      render: (_, collection) => (
        <Space>
          <Button
            size="small"
            type={collection.collection_id === selectedCollectionId ? "primary" : "default"}
            onClick={() => {
              setSelectedCollectionId(collection.collection_id)
              setActiveTabKey("rates")
            }}
          >
            View Rates
          </Button>
          <Button
            size="small"
            onClick={() => {
              setSelectedCollectionId(collection.collection_id)
              setActiveTabKey("update")
            }}
          >
            Upload Version
          </Button>
        </Space>
      ),
    },
  ]

  return (
    <>
      <Alert
        type="info"
        showIcon
        message="A rate card is made of one or more service tables."
        description="Each service table owns its vendor, service, delivery type, package type, and rate grid. Existing data starts as one service table per aggregate rate card."
        style={{ marginBottom: 16 }}
      />
      <Text strong style={{ display: "block", marginBottom: 8 }}>Service Tables</Text>
      <Table
        columns={columns}
        dataSource={serviceTableList}
        pagination={false}
        rowKey="collection_id"
        size="small"
      />
    </>
  )
}

function renderServiceTableSummary({ serviceTableList, vendorMap, vendorServiceMap }) {
  const columns = [
    {
      title: 'Vendor',
      dataIndex: 'vendor',
      key: 'vendor',
      render: (value) => vendorMap?.[value] || value || 'N/A',
    },
    {
      title: 'Service',
      dataIndex: 'vendor_service',
      key: 'vendor_service',
      render: (_, collection) => formatServiceName(collection, vendorServiceMap),
    },
    {
      title: 'Delivery',
      dataIndex: 'delivery_type',
      key: 'delivery_type',
      render: (value) => value?.toUpperCase() || 'N/A',
    },
    {
      title: 'Type',
      dataIndex: 'collection_type',
      key: 'collection_type',
      render: (value) => value?.toUpperCase() || 'N/A',
    },
    {
      title: 'Package',
      dataIndex: 'package_type',
      key: 'package_type',
      render: (value) => value || 'Standard',
    },
  ]

  return (
    <>
      <Text strong style={{ display: "block", marginBottom: 8 }}>Service Tables</Text>
      <Table
        columns={columns}
        dataSource={serviceTableList}
        pagination={false}
        rowKey="collection_id"
        size="small"
      />
    </>
  )
}

function renderServiceTableSelect({ serviceTableList, selectedCollectionId, setSelectedCollectionId, vendorServiceMap }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <Text strong style={{ display: "block", marginBottom: 8 }}>Service Table</Text>
      <Select
        value={selectedCollectionId}
        onChange={setSelectedCollectionId}
        style={{ width: "100%" }}
        disabled={serviceTableList.length <= 1}
      >
        {
          serviceTableList.map((collection) => (
            <Option key={collection.collection_id} value={collection.collection_id}>
              {formatServiceTableLabel(collection, vendorServiceMap)}
            </Option>
          ))
        }
      </Select>
    </div>
  )
}

function formatServiceTableLabel(collection, vendorServiceMap) {
  if (!collection) return "N/A"
  const serviceName = formatServiceName(collection, vendorServiceMap)
  const deliveryType = collection.delivery_type?.toUpperCase() || "N/A"
  const collectionType = collection.collection_type?.toUpperCase() || "N/A"
  const packageType = collection.package_type || "Standard"
  return `${serviceName} | ${deliveryType} | ${collectionType} | ${packageType}`
}

function formatServiceName(collection, vendorServiceMap) {
  if (!collection) return "N/A"
  return vendorServiceMap?.[`${collection.vendor};${collection.vendor_service}`] || collection.vendor_service || "N/A"
}

function parseRateListToRateCard(rateList) {
  let rateCard = {
    zone: {},
    country: {},
    recordCount: rateList?.length || 0,
    currency: rateList?.[0]?.price_ccy || null,
    weightUnit: rateList?.[0]?.weight_unit || "KGS",
  };
  let minWeight = null
  let maxWeight = null
  let openEndedFrom = null
  let weightRangeMetaMap = {}

  for (let record of rateList || []) {
    const weightFrom = Number(record.weight_from)
    const weightTill = record.weight_till == null ? null : Number(record.weight_till)

    let weightRange = `${record.weight_from}`
    if (record.weight_till == null) {
      weightRange = ">" + weightRange
    } else if (record.weight_till > record.weight_from) {
      weightRange += `-${record.weight_till}`
    }
    weightRangeMetaMap[weightRange] = {
      weightFrom: weightFrom,
      weightTill: weightTill,
    }

    if (!isNaN(weightFrom)) {
      minWeight = minWeight == null ? weightFrom : Math.min(minWeight, weightFrom)
      if (record.weight_till == null) {
        openEndedFrom = openEndedFrom == null ? weightFrom : Math.min(openEndedFrom, weightFrom)
      } else if (!isNaN(weightTill)) {
        maxWeight = maxWeight == null ? weightTill : Math.max(maxWeight, weightTill)
      }
    }

    switch (record.to_code_type.toLowerCase()) {
      case "zone":
        if (!rateCard.zone[record.to_code]) rateCard.zone[record.to_code] = {}
        rateCard.zone[record.to_code][weightRange] = { id: record.id, price: record.price_amt }
        break;
      case "country_alpha_2":
        if (!rateCard.country[record.to_code]) rateCard.country[record.to_code] = {}
        rateCard.country[record.to_code][weightRange] = { id: record.id, price: record.price_amt }
        break;
    }
  }

  let table = {
    zoneColumnList: Object.keys(rateCard.zone).sort(),
    countryColumnList: Object.keys(rateCard.country).sort(),
    rowList: [],
    recordCount: rateCard.recordCount,
    currency: rateCard.currency,
    weightUnit: rateCard.weightUnit,
  }
  table.columnList = [...table.zoneColumnList, ...table.countryColumnList]
  table.destinationCount = table.columnList.length
  table.weightRangeLabel = formatWeightRangeSummary({ minWeight, maxWeight, openEndedFrom, weightUnit: table.weightUnit })

  let weightRangeRowMap = {}
  let entries = [...Object.entries(rateCard.zone), ...Object.entries(rateCard.country)]
  entries.map(([code, weightRangeRateMap]) => {
    Object.entries(weightRangeRateMap).map(([weightRange, rateCell]) => {
      let rowMap = weightRangeRowMap[weightRange] || {}
      rowMap[code] = rateCell.price
      rowMap._rateCardIdMap = {
        ...(rowMap._rateCardIdMap || {}),
        [code]: rateCell.id,
      }

      weightRangeRowMap[weightRange] = rowMap
    })
  })

  Object.entries(weightRangeRowMap).map(([weightRange, rowMap]) => {
    const meta = weightRangeMetaMap[weightRange] || {}
    table.rowList.push({
      key: weightRange,
      weightRange: weightRange,
      _weightFrom: meta.weightFrom,
      _weightTill: meta.weightTill,
      ...rowMap
    })
  })

  return table
}

function formatWeightRangeSummary({ minWeight, maxWeight, openEndedFrom, weightUnit }) {
  if (minWeight == null) return "N/A"
  const unit = weightUnit || "KGS"
  if (openEndedFrom != null) return `${minWeight} - >${openEndedFrom} ${unit}`
  return `${minWeight} - ${maxWeight} ${unit}`
}