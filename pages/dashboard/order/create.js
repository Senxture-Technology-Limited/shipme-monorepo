import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import DashboardMenu from "../../../components/layout/DashboardMenu";
import ShipmentOrderCreateForm from "../../../components/form/ShipmentOrderCreateForm";

function Dashboard() {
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
        <div className="dashboard-page">
          <div className="container">
            <div className="row">
              <div className="col-12">
                <DashboardMenu />
              </div>
            </div>

            <div className="row">
              <div className="col-12">
                <div className="card-header px-0">
                  <h4 className=" mb-0">Create Shipment Order</h4>
                </div>
                <div className="card">
                  <div className="card-body">
                    <ShipmentOrderCreateForm
                        isLoading={false}
                        onSubmit={(fields) => {
                            setIsLoading(true);
                            rateService.quote(fields).then((credentialRating) => {
                                setCredentialRatingList(credentialRating);
                                setIsLoading(false);
                            })
                        }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default Dashboard;
