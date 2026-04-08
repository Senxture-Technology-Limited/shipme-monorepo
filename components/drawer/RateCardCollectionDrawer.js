import { useEffect, useState } from "react";
import { Button, Descriptions, Drawer, message } from "antd";
import rateCardClient from "../../helpers/rate-card-client";
import RateCardTable from "../elements/RateCardTable";
import RateCardCreateOrUpdateForm from "../form/RateCardCreateOrUpdateForm";
import { vendorService } from "../../services/vendor.service";
import { Label } from "reactstrap";

export default function RateCardCollectionDrawer({ collection, open, onClose, onUpdate }) {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const [rateCard, setRateCard] = useState(null)

  async function refresh(collection) {
    if (!collection) return
    console.log(collection)
    let rateList = await rateCardClient.listAllRateCardByCollectionId(collection.collection_id, 'admin')
    setRateCard(parseRateListToRateCard(rateList))
  }

  useEffect(() => {
    refresh(collection)
  }, [collection])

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
        <Descriptions layout="vertical" bordered>
          <Descriptions.Item label="Vendor">{collection?.vendor_display || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Service">{collection?.vendor_service_display || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Delivery Type">{collection?.delivery_type_display || 'N/A'}</Descriptions.Item>
          {collection?.package_type && <Descriptions.Item label="Package Type">{collection?.package_type}</Descriptions.Item>}
        </Descriptions>

        <br />

        {!!rateCard && <RateCardTable rateCard={rateCard} />}

        <br />
        <hr />
        <br />

        <label>UPDATE RATE CARD</label>

        {
          collection && <RateCardCreateOrUpdateForm
            collection={collection}
            vendorServiceMap={vendorServiceMap}
            onSubmit={(resp) => { onUpdate() }}
          />
        }
      </Drawer >
    </>
  )
}

function parseRateListToRateCard(rateList) {
  let rateCard = {};
  for (let record of rateList) {
    if (!rateCard.zone) rateCard.zone = {}
    if (!rateCard.country) rateCard.country = {}

    let weightRange = `${record.weight_from}`
    if (!record.weight_till) {
      weightRange = ">" + weightRange
    } else if (record.weight_till > record.weight_from) {
      weightRange += `-${record.weight_till}`
    }

    switch (record.to_code_type.toLowerCase()) {
      case "zone":
        if (!rateCard.zone[record.to_code]) rateCard.zone[record.to_code] = {}
        rateCard.zone[record.to_code][weightRange] = record.price_amt
        break;
      case "country_alpha_2":
        if (!rateCard.country[record.to_code]) rateCard.country[record.to_code] = {}
        rateCard.country[record.to_code][weightRange] = record.price_amt
        break;
    }
  }

  let table = {
    columnList: [...Object.keys(rateCard.zone), ...Object.keys(rateCard.country)],
    rowList: [],
  }

  let weightRangeRowMap = {}
  let entries = [...Object.entries(rateCard.zone), ...Object.entries(rateCard.country)]
  entries.map(([code, weightRangeRateMap]) => {
    Object.entries(weightRangeRateMap).map(([weightRange, rate]) => {
      let rowMap = weightRangeRowMap[weightRange] || {}
      rowMap[code] = rate

      weightRangeRowMap[weightRange] = rowMap
    })
  })

  Object.entries(weightRangeRowMap).map(([weightRange, rowMap]) => {
    table.rowList.push({ weightRange: weightRange, ...rowMap })
  })

  return table
}