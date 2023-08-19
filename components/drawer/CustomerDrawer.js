import { useEffect, useState } from "react";
import { Button, Descriptions, Drawer, Form, Input, InputNumber, Select, theme } from "antd";
import RateCardCollectionTable from "../table/RateCardCollectionTable";
let rateCardClient = require('../../helpers/rate-card-client')

export default function CustomerDrawer({ customer, open, onClose, onUpdate }) {
  const { token } = theme.useToken();

  const [allRateCardCollectionList, setAllRateCardCollectionList] = useState([]);
  const [rateCardCollectionList, setRateCardCollectionList] = useState([]);
  const [rateCardAssignmentForm] = Form.useForm();

  async function refresh(customer) {
    rateCardClient.listAllRateCardCollection('admin').then(resp => {
      setAllRateCardCollectionList(resp?.data || [])
    })

    if (!customer) return
    rateCardClient.listAssignedRateCardCollectionByCustomer(customer.acct_no, 'admin').then(resp => {
      setRateCardCollectionList(resp?.data || [])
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

        <Form
          form={rateCardAssignmentForm}
          name="advanced_search"
          style={{
            maxWidth: 'none',
            background: token.colorFillAlter,
            borderRadius: token.borderRadiusLG,
            padding: 24,
          }}
          // onFinish={onFinish}
          initialValues={{
            // name: collection?.name,
            // vendor_service: collection?.vendor && collection?.vendor_service ? `${collection.vendor};${collection?.vendor_service}` : null,
            // delivery_type: collection?.delivery_type,
          }}
        >
          <div className="row">
            <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
              <Form.Item
                name={`priority`}
                label={`Priority`}
                rules={[
                  {
                    required: true,
                    message: 'Input Priority!',
                  },
                ]}
              >
                <InputNumber min={1} precision={0}/>
              </Form.Item>
            </div>
            <div className="col-xxl-8 col-xl-8 col-lg-8 mb-3">
              <Form.Item
                name={`rate_card_collection_id`}
                label={`Assign Rate Card`}
                rules={[
                  {
                    required: true,
                    message: 'Select Rate Card!',
                  },
                ]}
              >
                <Select>
                  {
                    allRateCardCollectionList.map((collection) => (
                      <Option value={collection.collection_id}>{collection.name}</Option>
                    ))
                  }
                </Select>
              </Form.Item>
            </div>
            <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
              <Button
                type="primary"
                onClick={() => {
                  rateCardAssignmentForm.validateFields().then(values => {
                    rateCardClient.assignRateCardToCustomer({
                      customerAcctNo: customer.acct_no,
                      collectionId: values.rate_card_collection_id,
                      priority: values.priority,
                      userType: 'admin',
                    }
                    ).then(resp => {
                      refresh(customer)
                      rateCardAssignmentForm.resetFields()
                    })
                  })
                }}
              >Assign</Button>
            </div>
          </div>
        </Form>

        <RateCardCollectionTable
          collectionList={rateCardCollectionList}
          pagination={false}
        />

        {/* TODO: rate card assignment */}
        {/* TODO: update customer */}
      </Drawer >
    </>
  )
}
