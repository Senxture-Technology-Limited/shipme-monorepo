import RateCardTable from "../../components/elements/RateCardTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { rateCardService } from "../../services/rate.card.service";
import { vendorService } from "../../services/vendor.service";

function Rating() {
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const [rateCardList, setRateCardList] = useState([])

  const refresh = () => {
    rateCardService.list().then(resp => {
      // console.log(resp);
    });
  }

  useEffect(() => { refresh() }, []);

  return (
    <>
      <LayoutAdmin
        // pageTitle="Dashboard"
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        {
          rateCardList.map((rateCard) => {
            let userTierDisplayName = rateCard.userTier; // TODO get display name

            return (<>
              <div className="row">
                <div className="col-xxl-12">
                  <div className="card-header px-0">
                    <h4 className="card-title">{vendorServiceMap[rateCard.vendorService]} | {userTierDisplayName}</h4>
                  </div>
                  <div className="bid-table">
                    <RateCardTable
                      rateCard={rateCard}
                    />
                  </div>
                </div>
              </div >
            </>)
          })
        }
      </LayoutAdmin>
    </>
  );
}
export default Rating;
