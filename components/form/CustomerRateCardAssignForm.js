import { Button, Form, InputNumber, Select, theme } from "antd";
let rateCardClient = require('../../helpers/rate-card-client')


export default function CustomerRateCardAssignForm({ customer, rateCardCollectionList, onAssigned }) {
  const { token } = theme.useToken();
  const [form] = Form.useForm();
  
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
                  rateCardCollectionList.map((collection) => (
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

