import RateCardTable from "../../components/elements/RateCardTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { rateCardService } from "../../services/rate.card.service";
import { userTierService } from "../../services/user.tier.service";
import { vendorService } from "../../services/vendor.service";
import { Collapse } from 'antd';
import RateCardCreateOrUpdateForm from "../../components/form/RateCardCreateOrUpdateForm";
import { useRouter } from "next/router";

const { Panel } = Collapse;

function RateCard() {
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const [rateCardList, setRateCardList] = useState([])
  const [userTierMap, setUserTierMap] = useState([])

  const refresh = () => {
    userTierService.list(1, 99999).then(resp => {
      let userTierDisplayNameMap = resp?.data?.reduce((obj, item) => Object.assign(obj, { [item.id]: item.attributes.display_name }), {}) || {};
      setUserTierMap(userTierDisplayNameMap)

      rateCardService.list().then(resp => {
        if (!resp) return

        // Schema of rateCardMap:
        // { "{vendor};{service};{user_tier}": { 
        //    "zone": { "{zone_code}": { "{weight_range}": {rate} } },
        //    "counry": { "{country_alpha_2}": { "{weight_range}": {rate} } },
        // }
        let rateCardMap = {}

        resp.forEach((record) => {
          const key = `${record.vendor};${record.vendor_service};${record.delivery_type};${record.user_tier}`;
          let rateCard = rateCardMap[key] || {};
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

          rateCardMap[key] = rateCard
        })

        let rateCardList = []
        Object.entries(rateCardMap).map(([key, rateCard]) => {
          let [vendor, service, deliveryType, userTier] = key.split(";")
          let table = {
            header: `${vendorServiceMap[`${vendor};${service}`]} (${deliveryType.toUpperCase()}) | ${userTierDisplayNameMap[userTier]}`,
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

          rateCardList.push(table)
        })

        rateCardList.sort((a, b) => { return a.header.localeCompare(b.header) })
        setRateCardList(rateCardList)
      });
    })
  }

  useEffect(() => { refresh() }, []);
  const router = useRouter()

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                <RateCardCreateOrUpdateForm vendorServiceMap={vendorServiceMap} userTierMap={userTierMap} onSubmit={(resp) => {
                  router.reload(window.location.pathname)
                }} />
              </div>
            </div>
          </div>

          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">

                <Collapse defaultActiveKey={[]}>
                  {
                    rateCardList.map((rateCard, i) => {
                      return (<>
                        <Panel header={rateCard.header} key={i} style={{ overflowX: "auto", overflowY: "scroll" }}>
                          <RateCardTable rateCard={rateCard} />
                        </Panel>
                      </>)
                    })
                  }

                </Collapse>
              </div>
            </div>
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default RateCard;
