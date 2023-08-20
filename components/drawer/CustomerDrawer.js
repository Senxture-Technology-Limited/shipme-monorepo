import { useEffect, useState } from "react";
import { Button, Descriptions, Drawer, Popconfirm, message } from "antd";
import RateCardCollectionTable from "../table/RateCardCollectionTable";
import CustomerRateCardAssignForm from "../form/CustomerRateCardAssignForm";
import PssDiscountAssignmentTable from "../table/PssDiscountAssignmentTable";
import discountClient from "../../helpers/discount-client";
import CustomerPssDiscountAssignForm from "../form/CustomerPssDiscountAssignForm";
import CustomerUpdateForm from "../form/CustomerUpdateForm";
import { MinusCircleOutlined } from "@ant-design/icons";
let rateCardClient = require('../../helpers/rate-card-client')

export default function CustomerDrawer({ customer, open, onClose, onUpdate }) {
  const [showUpdate, setShowUpdate] = useState(false);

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

  return (
    <>
      <Drawer
        title={`${customer?.acct_no} (${customer?.company})`}
        placement="right"
        onClose={() => {
          setShowUpdate(false)
          onClose()
        }}
        open={open}
        width="75%"
      >
        {showUpdate ?
          <CustomerUpdateForm
            customer={customer}
            onSubmit={() => {
              refresh(customer)
              setShowUpdate(false)
              !!onUpdate && onUpdate()
            }}
            onCancel={(() => { setShowUpdate(false) })}
          /> :
          <>
            <Descriptions bordered column={{ xxl: 1, xl: 1, lg: 1, md: 1, sm: 1, xs: 1 }}>
              <Descriptions.Item label="Acct No.">{customer?.acct_no || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Company">{customer?.company || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Open Acc Date">{customer?.open_acct_date}</Descriptions.Item>
              <Descriptions.Item label="Manager">{customer?.manager || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Payment Term (days)">{customer?.payment_term_in_days || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Payment Schedule">{customer?.payment_schedule || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Status">{customer?.status || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Credit Limit">{customer?.credit_limit || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Discount">{customer?.discount || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Contacts">{customer?.contacts_html || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Address">{customer?.address_html || 'N/A'}</Descriptions.Item>
              <Descriptions.Item label="Remarks">{customer?.remarks || 'N/A'}</Descriptions.Item>
            </Descriptions>
            <br />
            <Button type="primary" onClick={() => { setShowUpdate(true) }}>Update</Button>
          </>
        }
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
          actionColumnList={[
            {
              title: '',
              dataIndex: 'action',
              key: 'name',
              render: (text, record) => {
                return <>
                  <Popconfirm
                    title="Confirm Remove"
                    description="Confirm to remove this rate card assignment?"
                    onConfirm={() => {
                      rateCardClient.unassignRateCardCollection({
                        collectionId: record.collection_id,
                        customerAcctNo: customer.acct_no,
                      }, 'admin').then(resp => {
                        if (!resp?.data) {
                          console.error(resp)
                          message.error("Network Error")
                          return
                        }
                        message.success("Rate card assignment removed")
                        refresh(customer)
                      }).catch(err => {
                        console.error(err)
                        message.error(err?.code ? err.message : "Network Error")
                      })
                    }}
                  >
                    <MinusCircleOutlined onClick={() => { }} />
                  </Popconfirm>
                </>
              }
            }
          ]}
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
          actionColumnList={[
            {
              title: '',
              dataIndex: 'action',
              key: 'name',
              render: (text, record) => {
                return <>
                  <Popconfirm
                    title="Confirm Remove"
                    description="Confirm to remove this discount assignment?"
                    onConfirm={() => {
                      discountClient.unassignDiscount({ id: record.id }, 'admin').then(resp => {
                        if (resp?.data) {
                          message.success("Rate card assignment removed")
                          refresh(customer)
                        }
                      }).catch(err => {
                        console.error(err)
                        message.error(err?.code ? err.message : "Network Error")
                      })
                    }}
                  >
                    <MinusCircleOutlined onClick={() => { }} />
                  </Popconfirm>
                </>
              }
            }
          ]}
        />

        <br />
        <br />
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