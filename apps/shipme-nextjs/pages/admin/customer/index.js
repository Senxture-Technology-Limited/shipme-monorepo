import { useEffect, useState } from "react";
import CustomerTable from "../../../components/table/CustomerTable"
import LayoutAdmin from "../../../components/layout/LayoutAdmin"
import { Button, Drawer } from "antd";
import customerClient from "../../../helpers/customer-client";

import CustomerBatchCreateDrawer from "../../../components/drawer/CustomerBatchCreateDrawer";
import CustomerDrawer from "../../../components/drawer/CustomerDrawer";
import CustomerCreateDrawer from "../../../components/drawer/CustomerCreateDrawer";
import moment from "moment-timezone";

function Customer() {
  const [openBatchCreateDrawer, setOpenBatchCreateDrawer] = useState(false);
  const [openCreateDrawer, setOpenCreateDrawer] = useState(false);

  const [customer, setCustomer] = useState(null);
  const [customerList, setCustomerList] = useState([]);
  const [customerPagination, setCustomerPagination] = useState({ page: 1, size: 30, total: 0 });

  useEffect(async () => {
    await refreshCustomerList(1)
  }, []);

  const processCustomer = (customer) => {
    customer.open_acct_date = customer.registered_at && moment(customer.registered_at).utc().format('YYYY-MM-DD')
    customer.contacts_str = customer.contact_list?.map((contact) => {
      return [contact.contact_name, contact.email, contact.phone_no].filter((v) => v).join(" | ")
    }).join("\n")
    customer.address_str = customer.address ? (`${customer.address.line_1 ? `${customer.address.line_1}\n` : ``}`) + (`${customer.address.line_2 ? `${customer.address.line_2}\n` : ``}`) + (`${customer.address.line_3 ? `${customer.address.line_3}\n` : ``}`) + (`${customer.address.line_4 ? `${customer.address.line_4}\n` : ``}`) : ``
    let contacts = customer.contacts_str?.split('\n')
    customer.contacts_html = contacts?.map((str, index) => (index == contacts?.length - 1) ? <>{str}</> : <>{str}<br /></>)
    let address = customer.address_str?.split('\n')
    customer.address_html = address?.map((str, index) => (index == address?.length - 1) ? <>{str}</> : <>{str}<br /></>)
    return customer
  }

  const refreshCustomerList = async (page) => {
    let resp = await customerClient.getCustomerList({}, page, 20, 'admin')
    let list = resp.data.list || []
    list = list.map(processCustomer)
    setCustomerList(list)
    setCustomerPagination(resp.data.pagination)
  }

  const refreshCustomer = async (customerId) => {
    let resp = await customerClient.getById(customerId, 'admin')
    setCustomer(processCustomer(resp.data))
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
                  onPageChange={(page) => { refreshCustomerList(page) }}
                  onRowClick={(customer) => {
                    setCustomer(customer)
                  }}
                />
              </div>
            </div>
          </div>
        </div>
        <CustomerCreateDrawer
          open={openCreateDrawer}
          onClose={() => { setOpenCreateDrawer(false) }}
          onSuccess={() => {
            setOpenCreateDrawer(false)
            refreshCustomerList(1)
          }}
        />
        <CustomerBatchCreateDrawer
          open={openBatchCreateDrawer}
          onClose={() => { setOpenBatchCreateDrawer(false) }}
          onSuccess={() => {
            setOpenBatchCreateDrawer(false)
            refreshCustomerList(1)
          }}
        />
        <CustomerDrawer
          customer={customer}
          open={!!customer}
          onClose={() => { setCustomer(null) }}
          onUpdate={() => {
            refreshCustomer(customer.customer_id)
            refreshCustomerList(customerPagination.page)
          }}
        />
      </LayoutAdmin>
    </>
  )
}
export default Customer
