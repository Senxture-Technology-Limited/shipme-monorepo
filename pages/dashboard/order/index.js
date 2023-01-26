import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import DashboardMenu from "../../../components/layout/DashboardMenu";

function Dashboard() {
  return (
    <>
      <LayoutDashboard
          pageTitle="Shipment Order"
          pageTitleSub={"Shipme HK | Shipment Order Page"}
          pageClass={"front"}
          pageSegments={[
            {name: "Dashboard", link: "/dashboard"},
            {name: "Order", link: "/dashboard/order"}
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
                  <h4 className=" mb-0">Shipment Order List</h4>
                </div>
                <div className="card">
                  <div className="card-body">
                    <div className="table-responsive">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Date</th>
                            <th>Status</th>
                            <th>From</th>
                            <th>To</th>
                            <th>Weight</th>
                            <th>Dimension</th>
                            <th>Price</th>
                          </tr>
                        </thead>
                        <tbody>
                          {/* <tr>
                            <td>2023-01-01</td>
                            <td>completed</td>
                            <td>US,20358</td>
                            <td>HK,0000</td>
                            <td>2301 KG</td>
                            <td>12 x 12 x 12 (CM)</td>
                            <td>HKD $1234</td>
                          </tr> */}
                        </tbody>
                      </table>
                    </div>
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
