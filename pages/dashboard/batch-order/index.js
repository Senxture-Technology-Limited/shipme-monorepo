import { useEffect, useState } from "react";
import moment from "moment-timezone";

import LayoutDashboard from "../../../components/layout/LayoutDashboard";
import { userClient } from "../../../helpers/user-client";
import BaseTable from "../../../components/table/BaseTable";

function BatchOrder() {
  const [orderList, setOrderList] = useState([])
  const [orderListPagination, setOrderListPagination] = useState({ size: 30, page: 1, total: 0 })

  useEffect(() => { refresh({ page: 1 }) }, [])

  const refresh = async ({ page }) => {
    const resp = await userClient.shipmentBatchList({ pagination: { page: page } })

    if (!resp) throw new Error("Please contact the administrator.");
    if (!!resp.error) throw resp.error;

    setOrderList(resp.list.map(result => ({ id: result.id, order: result })));
    setOrderListPagination(resp.pagination);
  }

  return (
    <>
      <LayoutDashboard
        pageTitle="Shipment Batch Order"
        pageTitleSub={"Shipme HK | Shipment Batch Order Page"}
        pageClass={"front"}
        pageSegments={[
          { name: "Dashboard", link: "/dashboard" },
          { name: "Order", link: "/dashboard/batch-order" }
        ]}
      >
        <div className="row">

        </div>
        <div className="row">
          <div className="col-12">
            <div className="card-header px-0">
              <h4 className=" mb-0">Shipment Batch Order List</h4>
              <a
                href="/dashboard/batch-order/create"
                class="btn btn-primary"
              >
                Batch Create
              </a>
            </div>
            <div className="card">
              <div className="card-body">
                <BaseTable
                  columns={[
                    { title: "Date", key: "date", dataIndex: "date" },
                    { title: "Customer No.", key: "customer_no", dataIndex: "customer_no" },
                    { title: "Shipment", key: "shipment", dataIndex: "shipment" },
                    {
                      title: "Details", key: "details", render: (text, record) => <>
                        <a className="btn btn-primary" target="_blank" href={`/dashboard/batch-order/create?id=${record.id}`}>DETAILS</a>
                      </>
                    },
                  ]}
                  data={orderList.map(({ id, order }) => {
                    console.log("OMG", order)
                    return {
                      id: order.id,
                      date: moment(order.createdAt).format("YYYY-MM-DD HH:mm:ss"),
                      customer_no: order.customer_no,
                      shipment: order.meta?.shipment_order_id_list?.length,
                    }
                  })}
                />
              </div>
            </div>
          </div>
        </div>
      </LayoutDashboard>
    </>
  );
}
export default BatchOrder;
