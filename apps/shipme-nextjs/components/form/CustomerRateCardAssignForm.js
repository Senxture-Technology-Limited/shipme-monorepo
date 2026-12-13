import { Button, Form, Select, theme } from "antd";
let rateCardClient = require('../../helpers/rate-card-client')


export default function CustomerRateCardAssignForm({ customer, rateCardGroupList, onAssigned }) {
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
      >
        <div className="row">
          <div className="col-xxl-10 col-xl-10 col-lg-10">
            <Form.Item
              name={`rate_card_group_id`}
              label={`Assign Rate Card Group`}
              rules={[{ required: true, message: 'missing' }]}
            >
              <Select
                showSearch
                optionFilterProp="children"
                placeholder="Search rate card group"
              >
                {
                  (rateCardGroupList || []).map((group) => (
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

