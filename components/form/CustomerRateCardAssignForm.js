import { Button, Form, InputNumber, Select, theme } from "antd";
import { RATE_CARD_COLLECTION_TYPE } from "../../services/constants";
import { useState } from "react";
let rateCardClient = require('../../helpers/rate-card-client')


export default function CustomerRateCardAssignForm({ customer, rateCardGroupList, onAssigned }) {
  const { token } = theme.useToken();
  const [form] = Form.useForm();

  const [groupOptionList, setGroupOptionList] = useState([]);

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
                  setGroupOptionList(rateCardGroupList.filter((group) => group.collection_type === e))
                  form.setFieldValue("rate_card_group_id", undefined)
                }}
              >
                {
                  Object.values(RATE_CARD_COLLECTION_TYPE).map((key) => (
                    <Select.Option key={key} value={key}>{key.toUpperCase()}</Select.Option>
                  ))
                }
              </Select>
            </Form.Item>
          </div>

          <div className="col-xxl-6 col-xl-6 col-lg-6">
            <Form.Item
              name={`rate_card_group_id`}
              label={`Assign Rate Card Group`}
              rules={[{ required: true, message: 'missing' }]}
            >
              <Select>
                {
                  groupOptionList.map((group) => (
                    <Select.Option key={group.rate_card_group_id} value={group.rate_card_group_id}>
                      {group.name}
                    </Select.Option>
                  ))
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
                    groupId: values.rate_card_group_id,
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

