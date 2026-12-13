import AdminShipmentOrderTable from "../../../components/elements/AdminShipmentOrderTable";
import LayoutAdmin from "../../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { adminClient } from "../../../helpers/admin-client";

function ShipmentOrder() {
  const [orderList, setOrderList] = useState([])
  const [orderListPagination, setOrderListPagination] = useState({ size: 30, page: 1, total: 0 })

  const [queryStatus, setQueryStatus] = useState('pending')
  const [queryReviewResult, setQueryReviewResult] = useState(null)

  const refresh = async ({ page }) => {
    const resp = await adminClient.shipmentList({
      filter: { status: queryStatus, reviewResult: queryReviewResult },
      pagination: { page: page },
      additional: { is_user_required: true }
    })

    if (!resp) throw new Error("Please contact the administrator.");
    if (!!resp.error) throw resp.error;

    setOrderList(resp.list.map(result => ({ id: result.id, order: result })));
    setOrderListPagination(resp.pagination);
  }

  useEffect(() => { refresh({ page: 1 }) }, [queryStatus, queryReviewResult]);

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          <div className="col-xxl-12">
            <div className="card-header px-0">
              <h4 className="card-title">Shipment Orders</h4>
            </div>

            <div className="row">
              <div className="col-xxl-12 col-xl-12 col-lg-12">
                <div className="card">
                  <div className="card-body">
                    <div className="col-xxl-12">
                      <div className="filter-nav mb-3">
                        <a className={queryStatus === "draft" ? "active" : "inactive"} onClick={() => {
                          setQueryStatus("draft")
                          setQueryReviewResult(null)
                        }}>DRAFT</a>
                        <a className={queryStatus === "pending_submit" ? "active" : "inactive"} onClick={() => {
                          setQueryStatus("pending_submit")
                          setQueryReviewResult(null)
                        }}>PENDING SUBMIT</a>
                        <a className={queryStatus === "pending" ? "active" : "inactive"} onClick={() => {
                          setQueryStatus("pending")
                          setQueryReviewResult(null)
                        }}>PENDING</a>
                        <a className={queryStatus === "reviewed" && queryReviewResult === "approved" ? "active" : "inactive"} onClick={() => {
                          setQueryStatus("reviewed")
                          setQueryReviewResult("approved")
                        }}>APPROVED</a>
                        <a className={queryStatus === "reviewed" && queryReviewResult === "rejected" ? "active" : "inactive"} onClick={() => {
                          setQueryStatus("reviewed")
                          setQueryReviewResult("rejected")
                        }}>REJECTED</a>
                      </div>
                      <AdminShipmentOrderTable
                        orderList={orderList}
                        pagination={orderListPagination}
                        onPageChange={(page) => { refresh({ page }) }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default ShipmentOrder;
