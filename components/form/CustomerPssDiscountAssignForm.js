import { Button, Form, Input, InputNumber, Select, theme } from "antd";
import discountClient from "../../helpers/discount-client";
import { VENDOR_MAP, VENDOR_ZONE_MAP } from "../../services/constants";
import { useState } from "react";

export default function CustomerPssDiscountAssignForm({ customer, onAssigned }) {
  const { token } = theme.useToken();
  const [form] = Form.useForm();

  const [vendor, setVendor] = useState('ups')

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
          <div className="col-xxl-3 col-xl-3 col-md-6 mb-3">
            <Form.Item
              name={`vendor`}
              label={`Vendor`}
              rules={[
                {
                  required: true,
                  message: 'Select Vendor!',
                },
              ]}
            >
              <Select onChange={(value) => setVendor(value)}>
                {Object.entries(VENDOR_MAP).map(([vendor, display]) => {
                  return <Option value={vendor}>{display}</Option>
                })}
              </Select>
            </Form.Item>
          </div>
          <div className="col-xxl-3 col-xl-3 col-md-6 mb-3">
            <Form.Item
              name={`to_code`}
              label={`Zone`}
              rules={[
                {
                  required: true,
                  message: 'Input Zone!',
                },
              ]}
            >
              <Select showSearch>
                {
                  Object.entries(VENDOR_ZONE_MAP[vendor] || {}).map(([key, display]) => {
                    return <Option value={key}>{display}</Option>
                  })
                }
              </Select>
            </Form.Item>
          </div>
          <div className="col-xxl-3 col-xl-3 col-md-6 mb-3">
            <Form.Item
              name={`delivery_type`}
              label={`Delivery Type`}
              rules={[
                {
                  required: true,
                  message: 'Select Delivery Type!',
                },
              ]}
            >
              <Select >
                <Option value="export">Export</Option>
                <Option value="import">Import</Option>
              </Select>
            </Form.Item>
          </div>
          <div className="col-xxl-3 col-xl-3 col-md-6 mb-3">
            <Form.Item
              name={`discount`}
              label={`Discount (%)`}
              rules={[
                {
                  required: true,
                  message: 'Input Discount!',
                },
              ]}
            >
              <InputNumber />
            </Form.Item>
          </div>
          <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
            <Button
              type="primary"
              onClick={() => {
                form.validateFields().then(values => {
                  discountClient.assignPssDiscountToCustomer({
                    customerAcctNo: customer.acct_no,
                    toCodeType: 'zone',
                    toCode: values.to_code,
                    vendor: values.vendor,
                    deliveryType: values.delivery_type,
                    discount: values.discount,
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

