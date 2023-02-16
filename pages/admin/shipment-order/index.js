import AdminShipmentOrderTable from "../../../components/elements/AdminShipmentOrderTable";
import LayoutAdmin from "../../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";

function ShipmentOrder() {
  const [orderList, setOrderList] = useState([])
  const [queryStatus, setQueryStatus] = useState('pending')

  const refresh = () => {
    shipmentOrderService.list('admin').then(resp => {
      setOrderList(resp?.map(result => ({ id: result.id, order: result })))
    });
  }

  useEffect(() => { refresh() }, []);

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

            <div className="filter-nav mb-4">
              <a className={queryStatus === "pending" ? "active" : "inactive"} onClick={() => { setQueryStatus("pending") }}>PENDING</a>
              <a className={queryStatus === "approved" ? "active" : "inactive"} onClick={() => { setQueryStatus("approved") }}>APPROVED</a>
              <a className={queryStatus === "rejected" ? "active" : "inactive"} onClick={() => { setQueryStatus("rejected") }}>REJECTED</a>
            </div>
            <div className="bid-table">
              <AdminShipmentOrderTable
                orderList={orderList}
              />
            </div>
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default ShipmentOrder;
