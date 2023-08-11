import { useState } from "react";
import CustomerTable from "../../../components/elements/CustomerTable"
import LayoutAdmin from "../../../components/layout/LayoutAdmin"
import { Drawer } from "antd";


function Customer() {
  const [open, setOpen] = useState(false);
  const [customerId, setCustomerId] = useState(null);

  const showDrawer = () => {
    setOpen(true);
    console.log("onOpen")
  };
  const onClose = () => {
    setOpen(false);
    console.log("onClose")
  };

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                <CustomerTable
                  onAction={(id) => { 
                    setCustomerId(id)
                    showDrawer()
                  }}
                />
              </div>
            </div>
          </div>
        </div>
        <Drawer title="Basic Drawer" placement="right" onClose={onClose} open={open}>
          <p>Some contents... {customerId}</p>
          <p>Some contents...</p>
          <p>Some contents...</p>
        </Drawer>
      </LayoutAdmin>
    </>
  )
}
export default Customer