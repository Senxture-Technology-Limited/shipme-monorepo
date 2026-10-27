import moment from "moment";
import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";

import dayjs from 'dayjs';
import { DatePicker, Select } from 'antd';
import DashboardShipmentOrderTable from "../../../components/table/DashboardShipmentOrderTable";
import { userClient } from "../../../helpers/user-client";
const { RangePicker } = DatePicker;

const dateFormat = 'YYYY-MM-DD';

const STATUS_FILTER_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "cancelled", label: "Cancelled" },
]

function Dashboard() {
  const [orderList, setOrderList] = useState([])
  const [orderListPagination, setOrderListPagination] = useState({ size: 30, page: 1, total: 0 })

  const [tillDate, setTillDate] = useState(moment())
  const [fromDate, setFromDate] = useState(moment().subtract(7, 'days'))
  const [status, setStatus] = useState("active")

  useEffect(() => {
    refresh({ fromDate, tillDate, status })
  }, [fromDate, tillDate, status])

  const refresh = async ({ fromDate, tillDate, status, page }) => {
    const resp = await userClient.shipmentList({
      filter: { fromDate: fromDate, tillDate: tillDate, status: status === "active" ? undefined : status },
      pagination: { page: page },
      additional: { is_user_required: true }
    })

    if (!resp) throw new Error("Please contact the administrator.");
    if (!!resp.error) throw resp.error;

    setOrderList(resp.list.map(result => ({ id: result.id, order: result })));
    setOrderListPagination(resp.pagination);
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
              <div className="col-3 mb-3">
                <Select
                  value={status}
                  options={STATUS_FILTER_OPTIONS}
                  onChange={(value) => setStatus(value)}
                  style={{ width: "100%" }}
                />
              </div>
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
                <DashboardShipmentOrderTable
                  orderList={orderList}
                  pagination={orderListPagination}
                  onPageChange={(page) => { refresh({ fromDate, tillDate, status, page }) }}
                  onDeleted={() => { refresh({ fromDate, tillDate, status, page: orderListPagination.page }) }}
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
