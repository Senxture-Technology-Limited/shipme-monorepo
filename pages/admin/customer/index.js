import { useEffect, useState } from "react";
import CustomerTable from "../../../components/table/CustomerTable"
import LayoutAdmin from "../../../components/layout/LayoutAdmin"
import { Button, Drawer } from "antd";
import customerClient from "../../../helpers/customer-client";

import CustomerBatchCreateDrawer from "../../../components/drawer/CustomerBatchCreateDrawer";
import CustomerDrawer from "../../../components/drawer/CustomerDrawer";

function Customer() {
  const [openBatchCreateDrawer, setOpenBatchCreateDrawer] = useState(false);

  const [customer, setCustomer] = useState(null);
  const [customerList, setCustomerList] = useState([]);
  const [customerPagination, setCustomerPagination] = useState({ page: 1, size: 30, total: 0 });

  useEffect(async () => {
    await refreshCustomerList(1)
  }, []);

  const refreshCustomerList = async (page) => {
    let resp = await customerClient.getCustomerList({}, page, 20, 'admin')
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
                <Button type="primary" onClick={() => { setOpenBatchCreateDrawer(true) }}>Batch Create</Button>
                <br /><br />
                <CustomerTable
                  pagination={customerPagination}
                  customerList={customerList}
                  onPageChange={(page) => { refreshCustomerList(page) }}
                  onRowClick={(customer) => {
                    console.log("omg", customer)
                    setCustomer(customer)
                  }}
                />
              </div>
            </div>
          </div>
        </div>
        <CustomerBatchCreateDrawer
          open={openBatchCreateDrawer}
          onClose={() => { setOpenBatchCreateDrawer(false) }}
          onSuccess={() => { refreshCustomerList(1) }}
        />
        <CustomerDrawer 
          customer={customer}
          open={!!customer}
          onClose={() => { setCustomer(null)}}
        />
      </LayoutAdmin>
    </>
  )
}
export default Customer
