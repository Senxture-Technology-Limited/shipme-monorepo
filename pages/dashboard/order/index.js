import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service"; 

function Dashboard() {
  const [orderList, setOrderList] = useState([])

  useEffect(() => {
    shipmentOrderService.list('user', {}).then((orderList) => {
      setOrderList(orderList)
    })
  }, [])

  return (
    <>
      <LayoutDashboard
        pageTitle="Shipment Order"
        pageTitleSub={"Shipme HK | Shipment Order Page"}
        pageClass={"front"}
        pageSegments={[
          { name: "Dashboard", link: "/dashboard" },
          { name: "Order", link: "/dashboard/order" }
        ]}
      >
        <div className="row">

        </div>
        <div className="row">
          <div className="col-12">
            <div className="card-header px-0">
              <h4 className=" mb-0">Shipment Order List</h4>
              <a
                href="/dashboard/order/create"
                class="btn btn-primary"
              >
                Create
              </a>
            </div>
            <div className="card">
              <div className="card-body">
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Specific Good Description</th>
                        <th>Status</th>
                        <th>From</th>
                        <th>To</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {
                        orderList?.map(order => {
                          return (
                            <tr>
                              <td>{order.createdAt}</td>
                              <td>{order.spec_good_desc}</td>
                              <td>{order.status}</td>
                              <td>{order.shipper_country_a2}</td>
                              <td>{order.receiver_country_a2}</td>
                              <td><a className="btn btn-primary" onClick={() => {onModify({...credential, id: id})}}>Modify</a></td>
                            </tr>
                          )
                        })
                      }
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
      </LayoutDashboard>
    </>
  );
}
export default Dashboard;
