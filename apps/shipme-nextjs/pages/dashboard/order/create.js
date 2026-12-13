import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import ShipmentOrderForm from "../../../components/form/ShipmentOrderForm";
import { useRouter } from 'next/router';
import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";

function Dashboard() {
  const router = useRouter();
  let { id: orderId, quotation_key: quotationKey } = router.query;
  if (Array.isArray(orderId) && orderId.length >= 1) orderId = orderId[0]

  const [me, setMe] = useState(null);
  const [order, setOrder] = useState(null)

  useEffect(async () => {
    if (!router.isReady) return;
    if (!!orderId) {
      const resp = await shipmentOrderService.getById(orderId, 'user')
      setOrder(resp)
    }
  }, [orderId])

  return (
    <>
      <LayoutDashboard
        pageTitle="Shipment Order"
        pageTitleSub={"Shipme HK | Shipment Order Page"}
        pageClass={"front"}
        pageSegments={[
          { name: "Dashboard", link: "/dashboard" },
          { name: "Order", link: "/dashboard/order" },
          { name: "Create", link: "/dashboard/order/create" },
        ]}
        setUser={setMe}
      >
        <div className="row">
          <div className="col-12">
            <div className="card-header px-0">
              <h4 className=" mb-0">Create Shipment Order</h4>
            </div>
            {
              !!me && (!orderId || !!order) ?
                <ShipmentOrderForm
                  values={order}
                  user={me}
                  userConfig={me.config}
                  onSubmit={(resp) => {
                    if (resp) router.push("/dashboard/order/details?id=" + resp.id)
                  }}
                  forceCreate={true}
                  quotationKey={quotationKey}
                /> : null
            }
          </div>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default Dashboard;
