import { Button, Checkbox, Descriptions, Form, Input, Select } from "antd";

const ruleRequired = { required: true, message: "required" }

export default function CredentialForm({ credential, buttonList }) {
  const [form] = Form.useForm();

  return (
    <>
      <Form
        form={form}
        initialValues={credential}
      >
        <Descriptions bordered column={{ xxl: 2, xl: 2, lg: 1, md: 1, sm: 1, xs: 1 }} className="mb-3">
          <Descriptions.Item label="Vendor">
            <Form.Item name="vendor" rules={[ruleRequired]}>
              <Select
                showSearch
                size='small'
                options={[
                  { value: "ups", label: "UPS" },
                  { value: "dhl", label: "DHL" },
                ]}
                filterOption={(input, option) =>
                  option.value.toLowerCase().includes(input.toLowerCase()) ||
                  option.label.toLowerCase().includes(input.toLowerCase())
                }
              />
            </Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Display Name">
            <Form.Item name="display_name" rules={[ruleRequired]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Acct No.">
            <Form.Item name="account_no" rules={[ruleRequired]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Username">
            <Form.Item name="username" rules={[ruleRequired]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Password">
            <Form.Item name="password" rules={[ruleRequired]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Access Key">
            <Form.Item name="access_key" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Blocked">
            <Form.Item name="blocked" rules={[]} valuePropName="checked"><Checkbox /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Public">
            <Form.Item name="is_public" rules={[]} valuePropName="checked"><Checkbox /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Remarks">
            <Form.Item name="remarks" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
        </Descriptions>

        {
          buttonList.map(button => {
            return <Button
              type={button.type ? button.type : "primary"}
              onClick={() => {
                if (button.skipValidate == true) {
                  button.onClick(values)
                } else {
                  form.validateFields().then(values => { button.onClick(values) })
                }
              }}
              className='mb-3'
              {...(button.isDanger ? { danger: true } : null)}
            >
              {button.txt}
            </Button>
          })
        }
      </Form >
    </>
  );
}

