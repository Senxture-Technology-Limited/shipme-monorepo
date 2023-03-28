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
    userTierService.list().then(resp => {
      let userTierDisplayNameMap = resp?.data?.reduce((obj, item) => Object.assign(obj, { [item.id]: item.attributes.display_name }), {}) || {};
      userTierDisplayNameMap[-1] = "General"
      setUserTierMap(userTierDisplayNameMap)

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

          rateCardWeightMap.vendor_service
        })

        let list = [] // rate card list
        Object.entries(rateCardMap).map(([vendorService, userTierMap]) => {
          Object.entries(userTierMap).map(([userTier, weightRangeMap]) => {
            let rateCard = {
              header: `${vendorServiceMap[vendorService]} | ${userTierDisplayNameMap[userTier]}`,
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
