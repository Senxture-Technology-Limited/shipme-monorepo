import { Button, Checkbox, Descriptions, Form, Input, Popconfirm, Select, Space } from "antd";
import { useState } from "react";
import { vendorService } from "../../services/vendor.service";
import { MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";

const ruleRequired = { required: true, message: "required" }

const VENDOR_VERSION_OPTIONS = {
  ups: [
    { value: "v1_basic", label: "v1 - Basic" },
    { value: "v2_oauth", label: "v2 - OAuth" },
  ],
  dhl: [
    { value: "v1_basic", label: "v1 - Basic" },
  ],
  kld: [
    { value: "oms_v1", label: "OMS - v1" },
  ],
}

export default function CredentialForm({ credential, buttonList }) {
  const [form] = Form.useForm();

  const [vendor, setVendor] = useState(credential.vendor);
  const [vendorVersion, setVendorVersion] = useState(credential.vendor_version);

  const [vendorVersionOptions, setVendorVersionOptions] = useState(VENDOR_VERSION_OPTIONS[credential?.vendor] || [])

  return (
    <>
      <Form
        form={form}
        initialValues={credential}
      >
        <Descriptions title="Info" bordered column={{ xxl: 2, xl: 2, lg: 1, md: 1, sm: 1, xs: 1 }} className="mb-3">
          <Descriptions.Item label="Vendor">
            <Form.Item name="vendor" rules={[ruleRequired]}>
              <Select
                showSearch
                size='small'
                options={[
                  { value: "ups", label: "UPS" },
                  { value: "dhl", label: "DHL" },
                  { value: "kld", label: "KLD" },
                ]}
                filterOption={(input, option) =>
                  option.value.toLowerCase().includes(input.toLowerCase()) ||
                  option.label.toLowerCase().includes(input.toLowerCase())
                }
                onChange={(e) => {
                  const _vendor = form.getFieldValue("vendor")
                  setVendor(_vendor)

                  const options = VENDOR_VERSION_OPTIONS[_vendor]
                  setVendorVersionOptions(options)

                  form.setFieldValue('vendor_version', options ? options[0]?.value : null)
                  const _vendorVersion = form.getFieldValue('vendor_version')
                  setVendorVersion(_vendorVersion)
                }}
              />
            </Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Version">
            <Form.Item name="vendor_version" rules={[ruleRequired]}>
              <Select
                showSearch
                size='small'
                options={vendorVersionOptions}
                filterOption={(input, option) =>
                  option.value.toLowerCase().includes(input.toLowerCase()) ||
                  option.label.toLowerCase().includes(input.toLowerCase())
                }
                onChange={(e) => {
                  setVendorVersion(form.getFieldValue('vendor_version'))
                }}
              />
            </Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Display Name">
            <Form.Item name="display_name" rules={[ruleRequired]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Acct No.">
            <Form.Item name="account_no" rules={[ruleRequired]}><Input /></Form.Item>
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
        <br />

        <Descriptions title="Credential" bordered column={{ xxl: 2, xl: 2, lg: 1, md: 1, sm: 1, xs: 1 }} className="mb-3">
          {renderCredentialDetailsForm(vendor, vendorVersion)}
        </Descriptions>
        <br />

        {
          buttonList.map(button => {
            return renderButton(form, button)
          })
        }
      </Form >
    </>
  );
}

const renderButton = (form, button) => {
  if (!!button.popConfirm) {
    return <Popconfirm
      title={button.popConfirm.title}
      description={button.popConfirm.description}
      onConfirm={() => {
        if (button.skipValidate == true) {
          button.onClick(form.getFieldsValue())
        } else {
          form.validateFields().then(values => { button.onClick(values) })
        }
      }}
    >
      <Button
        type={button.type ? button.type : "primary"}
        className='mb-3'
        {...(button.isDanger ? { danger: true } : null)}
      >
        {button.txt}
      </Button>
    </Popconfirm>
  }

  return <Button
    type={button.type ? button.type : "primary"}
    onClick={() => {
      if (button.skipValidate == true) {
        button.onClick(form.getFieldsValue())
      } else {
        form.validateFields().then(values => { button.onClick(values) })
      }
    }}
    className='mb-3'
    {...(button.isDanger ? { danger: true } : null)}
  >
    {button.txt}
  </Button>
}

const renderCredentialDetailsForm = (vendor, vendorVersion) => {
  switch (vendor) {
    case 'ups':
      switch (vendorVersion) {
        case 'v1_basic':
          return renderUpsV1CredentialDetailsForm()
        case 'v2_oauth':
          return renderUpsV2CredentialDetailsForm()
      }
    case 'kld':
      switch (vendorVersion) {
        case 'oms_v1':
          return renderKldOmsV1CredentialDetailsForm()
      }
  }

  return renderUpsV1CredentialDetailsForm()
}

const renderUpsV1CredentialDetailsForm = () => {
  return <>
    <Descriptions.Item label="Username">
      <Form.Item name={"username"} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Password">
      <Form.Item name={"password"} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Access Key">
      <Form.Item name={"access_key"} rules={[]}><Input /></Form.Item>
    </Descriptions.Item>
  </>
}

const renderUpsV2CredentialDetailsForm = () => {
  return <>
    <Descriptions.Item label="Client ID">
      <Form.Item name={["details", "client_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Client Secret">
      <Form.Item name={["details", "client_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
  </>
}

const renderKldOmsV1CredentialDetailsForm = () => {
  const vendorServiceMap = vendorService.getVendorServiceMap()
  const vendorServiceOptionList = Object.entries(vendorServiceMap).map(([key, name]) => { return { value: key, label: name } })
  const countryOptionList = [{ value: 'HK', label: 'HK - Hong Kong' }]

  return <>
    <Descriptions.Item label="App ID">
      <Form.Item name={["details", "app_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="App Secret">
      <Form.Item name={["details", "app_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Channel">
      <Form.List name={["details", "channel_list"]}>
        {(fields, { add, remove }) => {
          return <>
            {fields.map(field => (
              <Space key={field.key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                <Form.Item {...field} name={[field.name, 'channel']} rules={[]}>
                  <Input placeholder="Channel" />
                </Form.Item>
                <Form.Item {...field} name={[field.name, 'from_country_a2']} rules={[]}>
                  <Select
                    showSearch
                    defaultValue='HK'
                    options={countryOptionList}
                  />
                </Form.Item>
                <Form.Item {...field} name={[field.name, 'service']} rules={[]}>
                  <Select
                    showSearch
                    defaultValue={'ups;65'}
                    options={vendorServiceOptionList}
                  />
                </Form.Item>
                <MinusCircleOutlined onClick={() => remove(field.name)} />
              </Space>
            ))}
            <Form.Item>
              <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                Add
              </Button>
            </Form.Item>
          </>
        }}
      </Form.List>
    </Descriptions.Item>
  </>
}