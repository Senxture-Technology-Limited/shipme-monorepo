import { Button, Form, Select, theme } from "antd";
import { VENDOR_MAP } from "../../services/constants";
import credentialClient from "../../helpers/credential-client";

export default function CustomerCredentialAssignForm({ customer, credentialList, onAssigned }) {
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
          vendor: 'ups',
          delivery_type: 'export',
        }}
      >
        <div className="row">
          <div className="col-xxl-9 col-xl-9 col-md-9">
            <Form.Item
              name={`credential_id`}
              label={`Credential`}
              rules={[{ required: true, message: 'required' }]}
            >
              <Select showSearch>
                {credentialList?.map(credential => {
                  console.log("omg credential", credential)
                  return <Option value={credential.id}>{VENDOR_MAP[credential.vendor || credential.attributes?.vendor]} - {credential.account_no || credential.attributes?.account_no} | {credential.display_name || credential.attributes?.display_name}</Option>
                })}
              </Select>
            </Form.Item>
          </div>
          <div className="col-xxl-3 col-xl-3 col-lg-3">
            <Button
              type="primary"
              onClick={() => {
                form.validateFields().then(values => {
                  credentialClient.assignCredentialToCustomer({
                    customerAcctNo: customer.acct_no,
                    credentialId: values.credential_id,
                  }, 'admin').then(resp => {
                    form.resetFields()
                    onAssigned()
                  })
                })
              }}
            >Assign</Button>
          </div>
        </div>
      </Form >
    </>
  );
}

