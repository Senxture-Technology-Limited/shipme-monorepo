import { useEffect, useState } from "react";
import { Descriptions, Drawer } from "antd";
import RateCardCollectionTable from "../table/RateCardCollectionTable";
import CustomerRateCardAssignForm from "../form/CustomerRateCardAssignForm";
import PssDiscountAssignmentTable from "../table/PssDiscountAssignmentTable";
import discountClient from "../../helpers/discount-client";
import CustomerPssDiscountAssignForm from "../form/CustomerPssDiscountAssignForm";
let rateCardClient = require('../../helpers/rate-card-client')

export default function CustomerDrawer({ customer, open, onClose, onUpdate }) {
  const [allRateCardCollectionList, setAllRateCardCollectionList] = useState([]);
  const [rateCardCollectionList, setRateCardCollectionList] = useState([]);
  const [discountAssignmentList, setDiscountAssignmentList] = useState([]);

  async function refresh(customer) {
    rateCardClient.listAllRateCardCollection('admin').then(resp => {
      setAllRateCardCollectionList(resp?.data || [])
    })

    if (!customer) return
    rateCardClient.listAssignedRateCardCollectionByCustomer(customer.acct_no, 'admin').then(resp => {
      setRateCardCollectionList(resp?.data || [])
    })

    discountClient.listCustomerAssignedPssDiscount(customer.acct_no, 'admin').then(resp => {
      console.log(resp)
      setDiscountAssignmentList(resp?.data || [])
    })
  }

  useEffect(() => {
    refresh(customer)
  }, [customer])

  let contacts = customer?.contacts_str?.split('\n')
  contacts = contacts?.map((str, index) => (index == contacts?.length - 1) ? <>{str}</> : <>{str}<br /></>)

  let address = customer?.address_str?.split('\n')
  address = address?.map((str, index) => (index == address?.length - 1) ? <>{str}</> : <>{str}<br /></>)

  return (
    <>
      <Drawer
        title={`${customer?.acct_no} (${customer?.company})`}
        placement="right"
        onClose={() => {
          onClose()
        }}
        open={open}
        width="75%"
      >
        <Descriptions bordered column={{ xxl: 1, xl: 1, lg: 1, md: 1, sm: 1, xs: 1 }}>
          <Descriptions.Item label="Acct No.">{customer?.acct_no || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Company">{customer?.company || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Open Acc Date">{customer?.registered_at || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Manager">{customer?.manager || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Payment Term (days)">{customer?.payment_term_in_days || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Payment Schedule">{customer?.payment_schedule || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Status">{customer?.status || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Credit Limit">{customer?.credit_limit || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Discount">{customer?.discount || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Contacts">{contacts || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Address">{address || 'N/A'}</Descriptions.Item>
          <Descriptions.Item label="Remarks">{customer?.remarks || 'N/A'}</Descriptions.Item>
        </Descriptions>

        <br />
        <hr />
        <br />

        <h3>Assigned Rate Cards</h3>

        <CustomerRateCardAssignForm
          customer={customer}
          rateCardCollectionList={filterAssignedRateCard(allRateCardCollectionList, rateCardCollectionList)}
          onAssigned={() => { refresh(customer) }}
        />

        <RateCardCollectionTable
          collectionList={rateCardCollectionList}
          pagination={false}
        />

        <br />
        <hr />
        <br />

        <h3>Assigned PSS Discount</h3>

        <CustomerPssDiscountAssignForm
          customer={customer}
          onAssigned={() => { refresh(customer) }}
        />

        <PssDiscountAssignmentTable
          discountAssignmentList={discountAssignmentList}
          pagination={false}
        />

        <br />
        <br />

        {/* TODO: update customer */}
      </Drawer >
    </>
  )
}

function filterAssignedRateCard(allList, assignedList) {
  const assignedIdList = assignedList.map((assigned) => assigned.collection_id) 
  const allowed = allList.filter(collection => !assignedIdList.includes(collection.collection_id));
  console.log(allList, assignedList, allowed)
  return allowed
}