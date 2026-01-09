
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { vendorService } from "../../services/vendor.service";
import RateCardCreateOrUpdateForm from "../../components/form/RateCardCreateOrUpdateForm";
import { useRouter } from "next/router";
import RateCardCollectionTable from "../../components/table/RateCardCollectionTable";
import RateCardCollectionDrawer from "../../components/drawer/RateCardCollectionDrawer";

let rateCardClient = require('../../helpers/rate-card-client')

function RateCard() {
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const [rateCardCollectionList, setRateCardCollectionList] = useState([])
  const [collectionPagination, setCollectionPagination] = useState({ page: 1, size: 30, total: 0 });
  const [collection, setCollection] = useState(null);

  const refresh = async (pagination) => {
    const resp = await rateCardClient.listRateCardCollection({}, pagination.page, pagination.size, 'admin')
    setRateCardCollectionList(resp?.data?.list || [])
    setCollectionPagination(resp?.data?.pagination || collectionPagination)
  }

  useEffect(() => { refresh(collectionPagination) }, []);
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
                <RateCardCreateOrUpdateForm vendorServiceMap={vendorServiceMap} onSubmit={(resp) => {
                  router.reload(window.location.pathname)
                }} />
              </div>
            </div>
          </div>

          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                <RateCardCollectionTable
                  collectionList={rateCardCollectionList}
                  pagination={collectionPagination}
                  onPageChange={(page) => {
                    const newPagination = { ...collectionPagination, page: page }
                    setCollectionPagination(newPagination)
                    refresh(newPagination)
                  }}
                  onRowClick={(collection) => {
                    setCollection(collection)
                  }}
                />
              </div>
            </div>
          </div>
        </div>
        <RateCardCollectionDrawer
          collection={collection}
          onClose={() => { setCollection(null) }}
          open={!!collection}
          onUpdate={() => { 
            setCollection(null) 
            refresh(collectionPagination)
          }}
        />
      </LayoutAdmin>
    </>
  );
}
export default RateCard;
