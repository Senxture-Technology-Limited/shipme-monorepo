import { useEffect, useState } from "react";
import CustomerTable from "../../../components/elements/CustomerTable"
import LayoutAdmin from "../../../components/layout/LayoutAdmin"
import { Button, Drawer } from "antd";
import customerClient from "../../../helpers/customer-client";

import CustomerBatchCreateDrawer from "../../../components/elements/CustomerBatchCreateDrawer";

function Customer() {
  const [open, setOpen] = useState(false);
  const [openCreateDrawer, setOpenCreateDrawer] = useState(false);
  const [openBatchCreateDrawer, setOpenBatchCreateDrawer] = useState(false);

  const [customerId, setCustomerId] = useState(null);
  const [customerList, setCustomerList] = useState([]);
  const [customerPagination, setCustomerPagination] = useState({ page: 1, size: 30, total: 0 });

  const showDrawer = () => setOpen(true);
  const onClose = () => setOpen(false);

  useEffect(async () => {
    await refreshCustomerList(1)
  }, []);

  const refreshCustomerList = async (page) => {
    let resp = await customerClient.getCustomerList({}, page, 50)
    setCustomerList(resp.data.list || [])
    setCustomerPagination(resp.data.pagination)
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
          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                <Button type="primary" onClick={() => { setOpenCreateDrawer(true) }}>Create</Button>
                <Button type="primary" onClick={() => { setOpenBatchCreateDrawer(true) }}>Batch Create</Button>
                <br /><br />
                <CustomerTable
                  pagination={customerPagination}
                  customerList={customerList}
                  onAction={(id) => {
                    setCustomerId(id)
                    showDrawer()
                  }}
                  onPageChange={(page) => { refreshCustomerList(page) }}
                />
              </div>
            </div>
          </div>
        </div>
        <Drawer title="Create Customer" placement="right" onClose={() => { setOpenCreateDrawer(false) }} open={openCreateDrawer}>
          <p>Some contents...</p>
        </Drawer>
        <CustomerBatchCreateDrawer
          open={openBatchCreateDrawer}
          onClose={() => { setOpenBatchCreateDrawer(false) }}
          onSuccess={() => { refreshCustomerList(1) }}
        />
        <Drawer title="Customer Details" placement="right" onClose={onClose} open={open}>
          <p>Some contents... {customerId}</p>
          <p>Some contents...</p>
          <p>Some contents...</p>
        </Drawer>
      </LayoutAdmin>
    </>
  )
}
export default Customer
