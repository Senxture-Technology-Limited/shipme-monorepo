import { Button, Form, InputNumber, Select, theme } from "antd";
import { RATE_CARD_COLLECTION_TYPE } from "../../services/constants";
import { useState } from "react";
let rateCardClient = require('../../helpers/rate-card-client')


export default function CustomerRateCardAssignForm({ customer, rateCardCollectionList, onAssigned }) {
  const { token } = theme.useToken();
  const [form] = Form.useForm();

  const [collectionOptionList, setCollectionOptionList] = useState([]);

  return (
    <>
      <Form
        form={form}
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
          <div className="col-xxl-4 col-xl-4 col-lg-4">
            <Form.Item
              name={`rate_card_collection_type`}
              label={`Rate Card Type`}
              rules={[{ required: true, message: 'missing', }]}
            >
              <Select
                onChange={(e) => {
                  // refresh rate card collection by collection type
                  setCollectionOptionList(rateCardCollectionList.filter((collection) => collection.collection_type === e))
                }}
              >
                {
                  Object.values(RATE_CARD_COLLECTION_TYPE).map((key) => { return <Option value={key}>{key.toUpperCase()}</Option> })
                }
              </Select>
            </Form.Item>
          </div>

          <div className="col-xxl-6 col-xl-6 col-lg-6">
            <Form.Item
              name={`rate_card_collection_id`}
              label={`Assign Rate Card`}
              rules={[{ required: true, message: 'missing' }]}
            >
              <Select>
                {

                  collectionOptionList.map((collection) => (<Option value={collection.collection_id}>{collection.name}</Option>))
                }
              </Select>
            </Form.Item>
          </div>
          <div className="col-xxl-2 col-xl-2 col-lg-2">
            <Button
              type="primary"
              onClick={() => {
                form.validateFields().then(values => {
                  rateCardClient.assignRateCardToCustomer({
                    customerAcctNo: customer.acct_no,
                    collectionId: values.rate_card_collection_id,
                    userType: 'admin',
                  }
                  ).then(resp => {
                    form.resetFields()
                    onAssigned()
                  })
                })
              }}
            >Assign</Button>
          </div>
        </div>
      </Form>
    </>
  );
}

