import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import ShipmentOrderCreateForm from "../../../components/form/ShipmentOrderCreateForm";
import { shipmentOrderService } from "../../../services/shipment.order.service";
import { useState } from "react";
import { useRouter } from 'next/router';

function Dashboard() {
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter();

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
      >
        <div className="row">
          <div className="col-12">
            <div className="card-header px-0">
              <h4 className=" mb-0">Create Shipment Order</h4>
            </div>
            <div className="card">
              <div className="card-body">
                <ShipmentOrderCreateForm
                  isLoading={isLoading}
                  onSubmit={(fields) => {
                    setIsLoading(true);
                    shipmentOrderService.create(fields, 'user').then((resp) => {
                      console.log("resp", resp)
                      resp ? router.push("/dashboard/order") : setIsLoading(false);
                    })
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default Dashboard;
