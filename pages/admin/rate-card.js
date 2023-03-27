import RateCardTable from "../../components/elements/RateCardTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { rateCardService } from "../../services/rate.card.service";
import { userTierService } from "../../services/user.tier.service";
import { vendorService } from "../../services/vendor.service";
import { Collapse } from 'antd';

const { Panel } = Collapse;

function RateCard() {
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const [rateCardList, setRateCardList] = useState([])

  const refresh = () => {
    userTierService.list().then(resp => {
      console.log(resp)
      const userTierDisplayNameMap = resp?.data?.reduce((obj, item) => Object.assign(obj, { [item.id]: item.attributes.display_name }), {}) || {};
      console.log(userTierDisplayNameMap)

      rateCardService.list().then(resp => {
        if (!resp) return

        let rateCardMap = {}
        resp.forEach((rateCard) => {
          let rateCardVendorServiceMap = rateCardMap[rateCard.vendor_service] || {}
          let rateCardUserTierMap = rateCardVendorServiceMap[rateCard.user_tier] || {}
          const weightRange = `${rateCard.weight_from}-${rateCard.weight_till}`
          let rateCardWeightMap = rateCardUserTierMap[weightRange] || {}
          rateCardWeightMap[rateCard.to_country_alpha_2] = rateCard.price_amt
          rateCardUserTierMap[weightRange] = rateCardWeightMap
          rateCardVendorServiceMap[rateCard.user_tier] = rateCardUserTierMap
          rateCardMap[rateCard.vendor_service] = rateCardVendorServiceMap
        })
        console.log(rateCardMap)

        let list = []
        Object.entries(rateCardMap).map(([vendorService, userTierMap]) => {
          Object.entries(userTierMap).map(([userTier, weightRangeMap]) => {
            let rateCard = {
              vendorService: vendorService,
              userTier: userTierDisplayNameMap[userTier],
              countryAlpha2List: [],
              rateList: [],
            }

            Object.entries(weightRangeMap).map(([weightRange, countryMap]) => {
              let countryList = Object.keys(countryMap).sort()
              if (!rateCard.countryAlpha2List || rateCard.countryAlpha2List.length <= 0) rateCard.countryAlpha2List = countryList

              rateCard.rateList.push({ ...countryMap, weightRange: weightRange })
            })

            list.push(rateCard)
          })
        })

        setRateCardList(list)
      })
    });
  }

  useEffect(() => { refresh() }, []);

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <Collapse defaultActiveKey={[]}>
          {
            rateCardList.map((rateCard, i) => {
              let userTierDisplayName = rateCard.userTier; // TODO get display name
              let header = `${vendorServiceMap[rateCard.vendorService]} | ${userTierDisplayName}`

              return (<>
                <Panel header={header} key={i} style={{ overflowX: "auto", overflowY: "scroll" }}>
                  <RateCardTable rateCard={rateCard} />
                </Panel>
              </>)
            })
          }

        </Collapse>
      </LayoutAdmin>
    </>
  );
}
export default RateCard;
