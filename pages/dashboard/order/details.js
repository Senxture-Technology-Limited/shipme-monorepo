import LayoutDashboard from "../../../components/layout/LayoutDashboard";

import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";
import { useRouter } from "next/router";
import DashboardShipmentOrderDetails from "../../../components/elements/DashboardShipmentOrderDetails";

function ShipmentOrderDetails() {
  const router = useRouter();
  const orderId = router.query.id;

  const [order, setOrder] = useState([])
  const [isUpateForm, setIsUpdateForm] = useState(false)
  const [me, setMe] = useState(null)

  const refresh = () => {
    shipmentOrderService.getById(orderId, 'user').then(resp => { setOrder(resp) });
  }

  useEffect(() => {
    if (!router.isReady) return;
    refresh();
  }, [router.isReady]);

  return (
    <>
      <LayoutDashboard
        pageTitle="Shipment Order"
        pageTitleSub={"Shipme HK | Shipment Order Page"}
        pageClass={"front"}
        pageSegments={[
          { name: "Dashboard", link: "/dashboard" },
          { name: "Order", link: "/dashboard/order" },
          { name: "Details", link: `/dashboard/order/details?id=${orderId}` },
        ]}
        setUser={setMe}
      >
        <div className="row">
          <>
            <div className="col-xxl-12 col-xl-12 col-lg-12">
              <div className="card">
                <div className="card-body">
                  {
                    me && order ?
                      <DashboardShipmentOrderDetails
                        userConfig={me.config}
                        order={order}
                      /> : null
                  }
                </div>
              </div>
            </div>
          </>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default ShipmentOrderDetails;
