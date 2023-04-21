import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import ShipmentOrderCreateForm from "../../../components/form/ShipmentOrderCreateForm";
import { useRouter } from 'next/router';

function Dashboard() {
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
            <ShipmentOrderCreateForm 
              onSubmit={(resp) => {
                if (resp) router.push("/dashboard/order")
              }}
            />
          </div>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default Dashboard;
