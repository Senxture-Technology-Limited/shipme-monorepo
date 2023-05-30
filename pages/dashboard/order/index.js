import moment from "moment";
import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";

import dayjs from 'dayjs';
import { DatePicker } from 'antd';
const { RangePicker } = DatePicker;

const dateFormat = 'YYYY-MM-DD';

function Dashboard() {
  const [orderList, setOrderList] = useState([])

  const [tillDate, setTillDate] = useState(moment())
  const [fromDate, setFromDate] = useState(moment().subtract(7, 'days'))

  useEffect(() => {
    refresh({fromDate, tillDate})
  }, [fromDate, tillDate])

  const refresh = ({fromDate, tillDate}) => {
    shipmentOrderService.list('user', { 
      fromDate: fromDate.format(dateFormat), 
      tillDate: tillDate.add(1, 'day').format(dateFormat),
      isDetailRequired: true
    }).then((orderList) => {
      setOrderList(orderList)
    })
  }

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
            <div className="row">
              <div className="col-4 mb-3">
                <RangePicker
                  defaultValue={[dayjs(fromDate.format(dateFormat), dateFormat), dayjs(tillDate.format(dateFormat), dateFormat)]}
                  onChange={(meta) => {
                    if (!Array.isArray(meta)) return

                    let [from, till] = meta
                    setFromDate(moment(from.format(dateFormat), dateFormat))
                    setTillDate(moment(till.format(dateFormat), dateFormat))
                  }}
                />
              </div>
              <div className="mb-3" />
            </div>
            <div className="card">
              <div className="card-body">
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Shipme Acct No.</th>
                        <th>Shipment ID</th>
                        <th>Date</th>
                        <th>{'From > To'}</th>
                        <th>Specific Good Description</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {
                        orderList?.map(order => {
                          console.log(order)
                          const max = 25
                          let spec_good_desc = order?.spec_good_desc || ""
                          if (spec_good_desc.length > max) spec_good_desc = order.spec_good_desc.substring(0, max) + "..."

                          console.log(order.detail)
                          return (
                            <tr>
                              <td>{order.shipme_acct_no}</td>
                              <td>{order.detail?.vendor_resp?.ShipmentResponse?.ShipmentResults?.ShipmentIdentificationNumber}</td>
                              <td>{moment(order.createdAt).format("YYYY-MM-DD HH:mm:ss")}</td>
                              <td>{`${order.shipper_country_a2} > ${order.receiver_country_a2}`}</td>
                              <td>{spec_good_desc}</td>
                              <td>{shipmentOrderService.getStatusDisplayName(order)}</td>


                              <td>{<a className="btn btn-primary" href={`/dashboard/order/details?id=${order.id}`}>DETAILS</a>}</td>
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
