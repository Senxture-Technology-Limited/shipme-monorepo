import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import ShipmentOrderForm from "../../../components/form/ShipmentOrderForm";
import { useRouter } from 'next/router';
import { useState } from "react";

function Dashboard() {
  const router = useRouter();
  const [me, setMe] = useState(null);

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
              me ?
                <ShipmentOrderForm
                  user={me}
                  userConfig={me.config}
                  onSubmit={(resp) => {
                    if (resp) router.push("/dashboard/order/details?id=" + resp.id)
                  }}
                /> : null
            }
          </div>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default Dashboard;
