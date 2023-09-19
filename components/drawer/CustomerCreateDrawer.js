import { useState } from "react";
import { Drawer, message, } from "antd";
import CustomerForm from "../form/CustomerForm";

let customerClient = require('../../helpers/customer-client')

export default function CustomerCreateDrawer({ open, onClose, onSuccess }) {
  return (
    <>
      <Drawer
        title="Create Customer"
        placement="right"
        onClose={() => {
          onClose();
        }}
        open={open}
        width="75%"
      >
        {open ? <>
          <CustomerForm
            customer={null}
            onSubmit={(customer) => {
              console.log(customer)
              customerClient.create(customer, 'admin').then(resp => {
                message.success("Customer Created Successfully")
                !!onSuccess && onSuccess()
              }).catch(err => {
                console.error(err)
                message.error(err?.code ? err?.message : 'Network Error')
              })
            }}
            submitBtnText="Confirm & Create"
            onCancel={false}
          />
        </> : null}
      </Drawer >
    </>
  )
}
