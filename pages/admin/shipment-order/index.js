import AdminShipmentOrderTable from "../../../components/elements/AdminShipmentOrderTable";
import LayoutAdmin from "../../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";

function ShipmentOrder() {
  const [orderList, setOrderList] = useState([])
  const [formType, setFormType] = useState("")

  const refresh = () => {
    setFormType("")
    shipmentOrderService.list('admin').then(resp => {
      setOrderList(resp?.map(result => ({ id: result.id, order: result })))
    });
  }

  useEffect(() => { refresh() }, []);

  const getForm = () => {
    switch (formType) {
      case "update":
        return (
          <>
            {/* <UpdateForm
                            credential={credential}
                            onUpdate={(credential) => {
                                credentialService.update(credential.id, {data: credential}).then(() => {refresh();})
                            }}
                            onDelete={(id) => {
                                credentialService.remove(id).then(() => {refresh();})
                            }}
                            onCancel={() => {
                                refresh()
                            }}
                        /> */}
          </>
        )
      case "create":
      default:
        return (
          <>
            {/* <CredentialCreateForm
                            onSubmit={(fields, {resetForm}) => {
                                credentialService.create({data: fields}).then(() => {
                                    refresh();
                                    resetForm();
                                })
                            }}
                        /> */}
          </>
        )
    }
  }

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          {/* <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                {getForm()}
              </div>
            </div>
          </div> */}
          <div className="col-xxl-12">
            <div className="card-header px-0">
              <h4 className="card-title">Shipment Orders</h4>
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
