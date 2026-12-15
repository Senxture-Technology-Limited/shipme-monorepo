import { AutoComplete, Button, Checkbox, Descriptions, Form, Input, InputNumber, Popconfirm, Select, Space } from "antd";
import { useEffect, useState } from "react";
import { vendorService } from "../../services/vendor.service";
import { MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";
import countries from "countries-list";
import { addressService } from "../../services/address.service";
import { RULES } from "../../services/constants";
import { VENDOR_MAP } from "../constants/vendor";
import { credentialService } from "../../services/credential.service";

const ruleRequired = { required: true, message: "required" }

const countryOptionList = Object.entries(countries.countries).map(([alpha2, country], i) => {
  return { value: alpha2, label: alpha2 + " - " + country.name }
})

const autoCompleteOptionFilter = (inputValue, option) => option.label.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1

const PARTNER_VERSION_OPTIONS = {
  ups: [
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
  k5: [
    { value: "v1", label: "v1" },
  ],
}

const vendorServiceMap = vendorService.getVendorServiceMap()
const vendorServiceOptionList = Object.entries(vendorServiceMap).map(([key, name]) => { return { value: key, label: name } })

export default function CredentialForm({ credential, buttonList }) {
  const [form] = Form.useForm();

  const [partner, setPartner] = useState(credential.partner);
  const [partnerVersion, setPartnerVersion] = useState(credential.partner_version);

  const [partnerVersionOptions, setPartnerVersionOptions] = useState(PARTNER_VERSION_OPTIONS[credential?.partner] || [])

  const spCodeMap = addressService.getSpCodeMap()
  const [spCodeOptionList, setSpCodeOptionList] = useState([])
  const [spCodeCityMap, setSpCodeCityMap] = useState({});
  const [cityOptionList, setCityOptionList] = useState([]);

  const [lastPostalCode, setLastPostalcode] = useState("")

  const [isAddressFilled, setIsAddressFilled] = useState(!!credential?.details?.address?.is_filled)

  const [allCredentialList, setAllCredentialList] = useState([])

  const getCitySpCodeByCountryPostalCode = async (countryCode, postalCode) => {
    if (!["US", "CA"].includes(countryCode)) {
      return []
    }

    let req = {
      "country_a2": countryCode,
      "postal_code": postalCode,
    }

    let resp = await addressService.listSpCity(req, "user");
    return resp || []
  }

  const refreshCity = (latestSpCodeCityMap) => {
    const countryA2 = form.getFieldValue(["details", "address", "country_a2"])
    const postalCode = form.getFieldValue(["details", "address", "postal_code"])?.trim(" ", "")
    const spCode = form.getFieldValue(["details", "address", "sp_code"])

    const m = latestSpCodeCityMap || spCodeCityMap
    const countryMap = m[countryA2] || {}
    const postalCodeMap = countryMap[postalCode] || {}
    const citySet = postalCodeMap[spCode]

    setCityOptionList([])
    if (!citySet || citySet.length <= 0) return
    const cityList = [...citySet]

    form.setFieldValue(["details", "address", "city"], cityList[0])
    setCityOptionList(cityList.map(city => { return { value: city, label: city } }))
  }

  const refreshSpCodeAndCityOptionList = async () => {
    setSpCodeOptionList([])
    setCityOptionList([])
    form.setFieldValue(["details", "address", "sp_code"], "")
    form.setFieldValue(["details", "address", "city"], "")

    const countryA2 = form.getFieldValue(["details", "address", "country_a2"])
    const postalCode = form.getFieldValue(["details", "address", "postal_code"])?.trim(" ", "")

    if (!postalCode || postalCode == "" || postalCode == "N/A") {
      const optionList = spCodeMap[countryA2] && Object.entries(spCodeMap[countryA2]).map(([code, name]) => {
        return { value: code, label: `${code} (${name})` }
      })
      setSpCodeOptionList(optionList || [])
      return
    }

    const result = await getCitySpCodeByCountryPostalCode(countryA2, postalCode)
    let spcodeSet = new Set()
    let m = { ...spCodeCityMap }
    result?.map(r => {
      if (!r.sp_code) return;
      spcodeSet.add(r.sp_code)
      let countryMap = m[countryA2] || {}
      let postalCodeMap = countryMap[postalCode] || {}
      let citySet = postalCodeMap[r.sp_code] || new Set()
      citySet.add(r.city)

      postalCodeMap[r.sp_code] = citySet
      countryMap[postalCode] = postalCodeMap
      m[countryA2] = countryMap
    })

    const spCodeOptionList = [...spcodeSet].map(spcode => { return { label: spcode, value: spcode } })
    setSpCodeOptionList(spCodeOptionList)
    setSpCodeCityMap(m)
    spCodeOptionList[0] && form.setFieldValue(["details", "address", "sp_code"], spCodeOptionList[0]?.value)

    refreshCity(m)
  }

  const refreshAllCredentialList = async () => {
    await credentialService.all({}).then(resp => { setAllCredentialList(resp?.data || []) })
  }

  useEffect(() => {
    refreshAllCredentialList()
  }, [])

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
                  ...Object.entries(VENDOR_MAP).map(([key, value]) => { return { value: key, label: value.name } }),
                ]}
                filterOption={(input, option) =>
                  String(option.value).toLowerCase().includes(input.toLowerCase()) ||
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
                  String(option.value).toLowerCase().includes(input.toLowerCase()) ||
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
          <Descriptions.Item label="Address" span={2}>
            <Form.Item
              label="Fill Address"
              name={["details", "address", "is_filled"]}
              rules={[]}
              className='mb-2'
              valuePropName="checked"
            >
              <Checkbox onClick={(e) => { setIsAddressFilled(e.target.checked) }} />
            </Form.Item>
            {
              isAddressFilled ? <>
                <Form.Item
                  label="Country (國家)"
                  name={["details", "address", "country_a2"]}
                  rules={[ruleRequired]}
                  className='mb-2'
                >
                  <Select showSearch size='small' options={countryOptionList} onChange={() => {
                    refreshSpCodeAndCityOptionList()
                  }} />
                </Form.Item>

                <Form.Item
                  label="Postal Code (郵區)"
                  name={["details", "address", "postal_code"]}
                  rules={[ruleRequired]}
                  className='mb-2'
                >
                  <Input size='small' placeholder="input 'N/A' if not applicable" onBlur={() => {
                    if (form.getFieldValue(["details", "address", "postal_code"]) == lastPostalCode) return
                    setLastPostalcode(form.getFieldValue(["details", "address", "postal_code"]))
                    refreshSpCodeAndCityOptionList()
                  }} />
                </Form.Item>

                <Form.Item
                  label="State/Province Code (州/省代碼)"
                  name={["details", "address", "sp_code"]}
                  rules={[]}
                  className='mb-2'
                >
                  <AutoComplete
                    placeholder="e.g. AL, CA, NY, etc."
                    options={spCodeOptionList}
                    filterOption={autoCompleteOptionFilter}
                    onChange={() => {
                      refreshCity()
                    }}
                  />
                </Form.Item>

                <Form.Item
                  label="City (城市)"
                  name={["details", "address", "city"]}
                  rules={[RULES.charMax30, RULES.charOnlyAlphabetSpace, RULES.fedexShipperCityMin3(partner)]}
                  className='mb-2'
                >
                  <AutoComplete
                    size='small'
                    options={cityOptionList}
                  />
                </Form.Item>

                <Form.Item
                  label="Line 1 (地址 1)"
                  name={["details", "address", "line_1"]}
                  rules={[RULES.required, RULES.charMax35]}
                  className='mb-2'
                >
                  <Input size='small' placeholder='Unit/Flat, Floor' />
                </Form.Item>

                <Form.Item
                  label="Line 2 (地址 2)"
                  name={["details", "address", "line_2"]}
                  rules={[RULES.charMax35]}
                  className='mb-2'
                >
                  <Input size='small' placeholder='Building/Block Number, Street' />
                </Form.Item>

                <Form.Item
                  label="Line 3 (地址 3)"
                  name={["details", "address", "line_3"]}
                  rules={[RULES.charMax35]}
                  className='mb-2'
                >
                  <Input size='small' />
                </Form.Item>

                <Form.Item
                  label="Residential Address (住宅地址)"
                  name={["details", "address", "is_residential"]}
                  rules={[]}
                  className='mb-2'
                  valuePropName="checked"
                >
                  <Checkbox />
                </Form.Item>
              </> : null
            }

          </Descriptions.Item>
          <Descriptions.Item label="Remarks" span={2}>
            <Form.Item name="remarks" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Configuration" span={2}>
            <Form.Item name="blocked" rules={[]} valuePropName="checked"><Checkbox >Blocked</Checkbox></Form.Item>
            <Form.Item name="is_public" rules={[]} valuePropName="checked"><Checkbox>Public</Checkbox></Form.Item>
            <Form.Item name="is_without_discount" rules={[]} valuePropName="checked"><Checkbox>Without Discount</Checkbox></Form.Item>
            <Form.Item name="is_freight_collect" rules={[]} valuePropName="checked"><Checkbox>Freight Collect</Checkbox></Form.Item>
            <Form.Item name="is_third_party" rules={[]} valuePropName="checked"><Checkbox>Third Party</Checkbox></Form.Item>
            {partner === "fedex" ? <Form.Item name="is_spot_quote" rules={[]} valuePropName="checked"><Checkbox>Spot Quote</Checkbox></Form.Item> : null}
            <Form.Item name="is_kld_default" rules={[]} valuePropName="checked"><Checkbox>KLD Pickup Default</Checkbox></Form.Item>
            <Form.Item name="is_k5_default" rules={[]} valuePropName="checked"><Checkbox>K5 Pickup Default</Checkbox></Form.Item>
          </Descriptions.Item>
        </Descriptions>
        <br />

        <Descriptions title="Credential" bordered column={{ xxl: 1, xl: 1, lg: 1, md: 1, sm: 1, xs: 1 }} className="mb-3">
          {renderCredentialDetailsForm(partner, partnerVersion, credential)}
          <Descriptions.Item label="Daily Limit (每天限制)">
            <Form.Item
              label="Billable Weight (計價重量) (KG)"
              name={["details", "daily_limit", "billable_weight"]}
            ><InputNumber /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Pickup (取貨)">
            <Form.Item
              label="Credential (取貨帳號)"
              name={["details", "pickup", "credential_id"]}
            >
              <Select
                showSearch
                filterOption={(input, option) =>
                  option.label.toLowerCase().includes(input.toLowerCase())
                }
                size='small'
                options={allCredentialList.filter(c => c.attributes.partner == partner && c.id != credential.id && !c.attributes.blocked).map(c => { return { value: c.id, label: `${c.attributes.account_no} - ${c.attributes.display_name}` } })}
              />
            </Form.Item>
            <Button type='primary' onClick={() => { form.setFieldValue(["details", "pickup", "credential_id"], null) }}>Clear</Button>
          </Descriptions.Item>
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

const renderCredentialDetailsForm = (partner, partnerVersion, credential) => {
  switch (partner) {
    case 'ups':
      switch (partnerVersion) {
        case 'v2_oauth':
          return renderUpsV2CredentialDetailsForm(credential)
      }
    case 'dhl':
      switch (partnerVersion) {
        case 'v1_basic':
          return renderDhlV1CredentialDetailsForm(credential)
      }
    case 'fedex':
      switch (partnerVersion) {
        case 'v1_oauth':
          return renderFedexV1CredentialDetailsForm(credential)
      }
    case 'kld':
      switch (partnerVersion) {
        case 'v1':
          return renderKldV1CredentialDetailsForm(credential)
      }
    case 'k5':
      switch (partnerVersion) {
        case 'v1':
          return renderK5V1CredentialDetailsForm(credential)
      }
  }

  return renderUpsV2CredentialDetailsForm(credential)
}


const renderUpsV2CredentialDetailsForm = (credential) => {
  const [transportationBillType, setTransportationBillType] = useState(credential.details?.transportation_bill?.type)

  return <>
    <Descriptions.Item label="Client ID">
      <Form.Item name={["details", "client_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Client Secret">
      <Form.Item name={["details", "client_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Transportation Bill ">
      <Form.Item name={["details", "transportation_bill", "type"]} rules={[ruleRequired]} className='mb-2'>
        <Select
          showSearch
          options={[
            { value: 'shipper', label: 'Shipper' },
            { value: 'third_party', label: 'Third Party' },
            { value: 'freight_collect', label: 'Freight Collect' },
          ]}
          defaultValue="shipper"
          onChange={(value) => { setTransportationBillType(value) }}
        />
      </Form.Item>

      {
        transportationBillType == 'third_party' || transportationBillType == 'freight_collect' ? <>
          <Form.Item
            label="Account (賬號)"
            name={["details", "transportation_bill", "account"]}
            rules={[ruleRequired]}
            className='mb-2'
          >
            <Input />
          </Form.Item>

          <Form.Item
            label="Country (國家)"
            name={["details", "transportation_bill", "country_a2"]}
            rules={[ruleRequired]}
            className='mb-2'
          >
            <Select showSearch size='small' options={countryOptionList} />
          </Form.Item>

          <Form.Item
            label="Postal Code (郵區)"
            name={["details", "transportation_bill", "postal_code"]}
            rules={[ruleRequired]}
            className='mb-2'
          >
            <Input size='small' placeholder="input 'N/A' if not applicable" />
          </Form.Item>

          <Form.Item
            label="State/Province Code (州/省代碼)"
            name={["details", "transportation_bill", "sp_code"]}
            rules={[]}
            className='mb-2'
          >
            <Input placeholder="e.g. AL, CA, NY, etc." />
          </Form.Item>

          <Form.Item
            label="City (城市)"
            name={["details", "transportation_bill", "city"]}
            rules={[RULES.charMax30, RULES.charOnlyAlphabetSpace]}
            className='mb-2'
          >
            <Input size='small' />
          </Form.Item>

          <Form.Item
            label="Line 1 (地址 1)"
            name={["details", "transportation_bill", "line_1"]}
            rules={[RULES.required, RULES.charMax35]}
            className='mb-2'
          >
            <Input size='small' placeholder='Unit/Flat, Floor' />
          </Form.Item>

          <Form.Item
            label="Line 2 (地址 2)"
            name={["details", "transportation_bill", "line_2"]}
            rules={[RULES.charMax35]}
            className='mb-2'
          >
            <Input size='small' placeholder='Building/Block Number, Street' />
          </Form.Item>

          <Form.Item
            label="Line 3 (地址 3)"
            name={["details", "transportation_bill", "line_3"]}
            rules={[RULES.charMax35]}
            className='mb-2'
          >
            <Input size='small' />
          </Form.Item>

          <Form.Item
            label="Residential Address (住宅地址)"
            name={["details", "transportation_bill", "is_residential"]}
            rules={[]}
            className='mb-2'
            valuePropName="checked"
          >
            <Checkbox />
          </Form.Item>
        </> : null
      }
      {
        transportationBillType == 'third_party' || transportationBillType == 'freight_collect' ? <>
          <Form.Item
            label="Weight From (最少重量) (KG)"
            name={["details", "transportation_bill", "weight_from"]}
            rules={[]}
            className='mb-2'
          >
            <InputNumber />
          </Form.Item>
          <Form.Item
            label="Weight To (最大重量) (KG)"
            name={["details", "transportation_bill", "weight_to"]}
            rules={[]}
            className='mb-2'
          >
            <InputNumber />
          </Form.Item>
        </> : null
      }
    </Descriptions.Item>
  </>
}

const renderDhlV1CredentialDetailsForm = (credential) => {
  const [transportationBillType, setTransportationBillType] = useState(credential.details?.transportation_bill?.type)

  return <>
    <Descriptions.Item label="Username">
      <Form.Item name={"username"} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Password">
      <Form.Item name={"password"} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
  </>
}

const renderFedexV1CredentialDetailsForm = (credential) => {
  const [transportationBillType, setTransportationBillType] = useState(credential.details?.transportation_bill?.type)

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
    <Descriptions.Item label="" />
    <Descriptions.Item label="Client ID (TEST)">
      <Form.Item name={["details", "test_client_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Client Secret (TEST)">
      <Form.Item name={["details", "test_client_secret"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
  </>
}
const renderKldV1CredentialDetailsForm = (credential) => {
  const [transportationBillType, setTransportationBillType] = useState(credential.details?.transportation_bill?.type)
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

const renderK5V1CredentialDetailsForm = (credential) => {
  const [transportationBillType, setTransportationBillType] = useState(credential.details?.transportation_bill?.type)

  return <>
    <Descriptions.Item label="Client ID">
      <Form.Item name={["details", "client_id"]} rules={[ruleRequired]}><Input /></Form.Item>
    </Descriptions.Item>
    <Descriptions.Item label="Token">
      <Form.Item name={["details", "token"]} rules={[ruleRequired]}><Input /></Form.Item>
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