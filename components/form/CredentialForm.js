import { Button, Checkbox, Descriptions, Form, Input, Popconfirm, Select, Space } from "antd";
import { useState } from "react";
import { vendorService } from "../../services/vendor.service";
import { MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";

const ruleRequired = { required: true, message: "required" }

const PARTNER_VERSION_OPTIONS = {
  ups: [
    { value: "v1_basic", label: "v1 - Basic" },
    { value: "v2_oauth", label: "v2 - OAuth" },
  ],
  dhl: [
    { value: "v1_basic", label: "v1 - Basic" },
  ],
  fedex: [
    { value: "v1_oauth", label: "v1 - OAuth" },
  ],
  kld: [
    { value: "v1", label: "v1 - Rating (OMS), Shipping (OIS)" },
  ],
}

export default function CredentialForm({ credential, buttonList }) {
  const [form] = Form.useForm();

  const [partner, setPartner] = useState(credential.partner);
  const [partnerVersion, setPartnerVersion] = useState(credential.partner_version);

  const [partnerVersionOptions, setPartnerVersionOptions] = useState(PARTNER_VERSION_OPTIONS[credential?.partner] || [])

  return (
    <>
      <Form
        form={form}
        initialValues={credential}
      >
        <Descriptions title="Info" bordered column={{ xxl: 2, xl: 2, lg: 1, md: 1, sm: 1, xs: 1 }} className="mb-3">
          <Descriptions.Item label="Partner">
            <Form.Item name="partner" rules={[ruleRequired]}>
              <Select
                showSearch
                size='small'
                options={[
                  { value: "ups", label: "UPS" },
                  { value: "dhl", label: "DHL" },
                  { value: "fedex", label: "FedEx" },
                  { value: "kld", label: "KLD" },
                ]}
                filterOption={(input, option) =>
                  option.value.toLowerCase().includes(input.toLowerCase()) ||
                  option.label.toLowerCase().includes(input.toLowerCase())
                }
                onChange={(e) => {
                  const _partner = form.getFieldValue("partner")
                  setPartner(_partner)

                  const options = PARTNER_VERSION_OPTIONS[_partner]
                  setPartnerVersionOptions(options)

                  form.setFieldValue('partner_version', options ? options[0]?.value : null)
                  const _partnerVersion = form.getFieldValue('partner_version')
                  setPartnerVersion(_partnerVersion)
                }}
              />
            </Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Version">
            <Form.Item name="partner_version" rules={[ruleRequired]}>
              <Select
                showSearch
                size='small'
                options={partnerVersionOptions}
                filterOption={(input, option) =>
                  option.value.toLowerCase().includes(input.toLowerCase()) ||
                  option.label.toLowerCase().includes(input.toLowerCase())
                }
                onChange={(e) => {
                  setPartnerVersion(form.getFieldValue('partner_version'))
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
          <Descriptions.Item label="Remarks" span={2}>
            <Form.Item name="remarks" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Configuration" span={2}>
            <Form.Item name="blocked" rules={[]} valuePropName="checked"><Checkbox >Blocked</Checkbox></Form.Item>
            <Form.Item name="is_public" rules={[]} valuePropName="checked"><Checkbox>Public</Checkbox></Form.Item>
            <Form.Item name="is_without_discount" rules={[]} valuePropName="checked"><Checkbox>Without Discount</Checkbox></Form.Item>
          </Descriptions.Item>
        </Descriptions>
        <br />

        <Descriptions title="Credential" bordered column={{ xxl: 2, xl: 2, lg: 1, md: 1, sm: 1, xs: 1 }} className="mb-3">
          {renderCredentialDetailsForm(partner, partnerVersion)}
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

const renderCredentialDetailsForm = (partner, partnerVersion) => {
  switch (partner) {
    case 'ups':
      switch (partnerVersion) {
        case 'v1_basic':
          return renderUpsV1CredentialDetailsForm()
        case 'v2_oauth':
          return renderUpsV2CredentialDetailsForm()
      }
    case 'dhl':
      switch(partnerVersion) {
        case 'v1_basic':
          return renderDhlV1CredentialDetailsForm()
      }
    case 'fedex':
      switch (partnerVersion) {
        case 'v1_oauth':
          return renderFedexV1CredentialDetailsForm()
      }
    case 'kld':
      switch (partnerVersion) {
        case 'v1':
          return renderKldV1CredentialDetailsForm()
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

const renderDhlV1CredentialDetailsForm = () => {
  return <>
  <Descriptions.Item label="Username">
    <Form.Item name={"username"} rules={[ruleRequired]}><Input /></Form.Item>
  </Descriptions.Item>
  <Descriptions.Item label="Password">
    <Form.Item name={"password"} rules={[ruleRequired]}><Input /></Form.Item>
  </Descriptions.Item>
</>
}

const renderFedexV1CredentialDetailsForm = () => {
  return <>
    <Descriptions.Item label="Client ID">
      <Form.Item name={["details", "client_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Client Secret">
      <Form.Item name={["details", "client_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Client ID (Track)">
      <Form.Item name={["details", "track_client_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Client Secret (Track)">
      <Form.Item name={["details", "track_client_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Acct No. (TEST)">
      <Form.Item name={["details", "test_account_no"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label=""/>
    <Descriptions.Item label="Client ID (TEST)">
      <Form.Item name={["details", "test_client_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Client Secret (TEST)">
      <Form.Item name={["details", "test_client_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
  </>
}

const renderKldV1CredentialDetailsForm = () => {
  const vendorServiceMap = vendorService.getVendorServiceMap()
  const vendorServiceOptionList = Object.entries(vendorServiceMap).map(([key, name]) => { return { value: key, label: name } })
  const countryOptionList = [{ value: 'HK', label: 'HK - Hong Kong' }]

  return <>
    <Descriptions.Item label="App Key (OIS)">
      <Form.Item name={["details", "ois", "app_key"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="App Secret (OIS)">
      <Form.Item name={["details", "ois", "app_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="App ID (OMS)">
      <Form.Item name={["details", "oms", "app_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="App Secret (OMS)">
      <Form.Item name={["details", "oms", "app_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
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
                    options={countryOptionList}
                  />
                </Form.Item>
                <Form.Item {...field} name={[field.name, 'vendor_service']} rules={[]}>
                  <Select
                    showSearch
                    options={vendorServiceOptionList}
                  />
                </Form.Item>
                <MinusCircleOutlined onClick={() => remove(field.name)} />
              </Space>
            ))}
            <Form.Item>
              <Button type="dashed" onClick={() => add({ channel: '', from_country_a2: 'HK', vendor_service: 'ups;65' })} block icon={<PlusOutlined />}>
                Add
              </Button>
            </Form.Item>
          </>
        }}
      </Form.List>
    </Descriptions.Item>
  </>
}