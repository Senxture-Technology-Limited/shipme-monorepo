
import { message } from "antd";
import customerClient from "../../helpers/customer-client";
import CustomerForm from "./CustomerForm";

export default function CustomerUpdateForm({ customer, onSubmit, onCancel }) {

  return (
    <>
      <CustomerForm
        customer={customer}
        onSubmit={(values) => {
          customerClient.update({ ...values, id: customer.id }, 'admin').then(resp => {
            message.success("Customer Updated Successfully")
            !!onSubmit && onSubmit();
          }).catch(err => {
            console.error(err)
            message.error(err?.code ? err?.message : 'Network Error')
          })
        }}
        submitBtnText="Confirm & Update"
        onCancel={() => { onCancel() }}
      />
    </>
  );
}

