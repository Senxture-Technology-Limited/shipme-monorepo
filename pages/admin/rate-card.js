
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { vendorService } from "../../services/vendor.service";
import RateCardCreateOrUpdateForm from "../../components/form/RateCardCreateOrUpdateForm";
import RateCardCollectionTable from "../../components/table/RateCardCollectionTable";
import RateCardCollectionDrawer from "../../components/drawer/RateCardCollectionDrawer";
import { Button, Drawer, Space, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";

let rateCardClient = require('../../helpers/rate-card-client')
const { Text, Title } = Typography;

function RateCard() {
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const [rateCardCollectionList, setRateCardCollectionList] = useState([])
  const [collectionPagination, setCollectionPagination] = useState({ page: 1, size: 30, total: 0 });
  const [collection, setCollection] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const refresh = async (pagination) => {
    const resp = await rateCardClient.listRateCardCollection({}, pagination.page, pagination.size, 'admin')
    setRateCardCollectionList(resp?.data?.list || [])
    setCollectionPagination(resp?.data?.pagination || collectionPagination)
  }

  useEffect(() => { refresh(collectionPagination) }, []);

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
                <Space
                  align="start"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }}
                >
                  <div>
                    <Title level={4} style={{ marginBottom: 4 }}>Rate Cards</Title>
                    <Text type="secondary">Manage aggregate rate cards and the service tables they contain.</Text>
                  </div>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => setShowCreateForm(true)}
                  >
                    Create Rate Card
                  </Button>
                </Space>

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
        <Drawer
          title="Create Rate Card"
          placement="right"
          width="50%"
          open={showCreateForm}
          onClose={() => setShowCreateForm(false)}
        >
          <RateCardCreateOrUpdateForm
            vendorServiceMap={vendorServiceMap}
            submitLabel="Create Rate Card"
            onSubmit={(resp) => {
              setShowCreateForm(false)
              refresh(collectionPagination)
            }}
          />
        </Drawer>
      </LayoutAdmin>
    </>
  );
}
export default RateCard;
