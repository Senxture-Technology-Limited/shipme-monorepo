import { AutoComplete, Button, Card, Checkbox, Col, Descriptions, Form, Input, InputNumber, message, Popover, Row, Select, Table } from 'antd';
import Loader from "../elements/Loader";
import { useState } from "react";
import { addressService } from '../../services/address.service';
import { VENDOR_MAP, VENDOR_SERVICE_MAP } from "../constants/vendor";
import countries from "countries-list";
import { FILTER_OPTION, RULES } from '../../services/constants';
import { InfoCircleOutlined, MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import { shipmentOrderService } from '../../services/shipment.order.service';
import BigNumber from 'bignumber.js';

// TODO: OMG convert KG/CM to LB/IN if necessary (at the back)
// TODO: OMG quotation card

/* Initial Values */

let initialValues = {
  customer_no: "",
  from: {
    country_a2: "",
    postal_code: "",
    sp_code: "",
    city: "",
    is_residential: false,
  },
  to: {
    country_a2: "",
    postal_code: "",
    sp_code: "",
    city: "",
    is_residential: false,
  },
  service_list: [],
  package_list: [{ quantity: 1 }],
  tax_and_duty: {
    type: ""
  },
  additional: {
    lithium_cells: "",
    is_direct_delivery_only: false,
    signature_type: "",
    declared_val: 0,
  },

  // flag control
  flag: {
    is_tint_required: true,
    is_service_required: false,
  },

  // Temporary usage
  _service_map: {},
};

const defaultOption = { label: "-- SELECT --", value: "", key: "default" }

// Form

export default function ShipmentQuotationForm({ user }) {
  const [form] = Form.useForm();
  const [isLoading, setIsLoading] = useState(false);

  const [vendor, setVendor] = useState(null);

  const [fromCountryCode, setFromCountryCode] = useState("");
  const [fromPostalCode, setFromPostalCode] = useState("");

  const [toCountryCode, setToCountryCode] = useState("");
  const [toPostalCode, setToPostalCode] = useState("");

  const [fromSpOptionList, setFromSpOptionList] = useState([]);
  const [fromCityOptionList, setFromCityOptionList] = useState([]);
  const [fromSpCityOptionMap, setFromSpCityOptionMap] = useState({});
  const [toSpOptionList, setToSpOptionList] = useState([]);
  const [toCityOptionList, setToCityOptionList] = useState([]);
  const [toSpCityOptionMap, setToSpCityOptionMap] = useState({});

  const [quotationList, setQuotationList] = useState([]);

  const [isServiceAllowed, setIsServiceAllowed] = useState(false);

  // Refresh

  const refreshIsServiceAllowed = () => {
    const isAllowed = !!form.getFieldValue(["from", "postal_code"]) && !!form.getFieldValue(["to", "postal_code"])
    setIsServiceAllowed(isAllowed)
    form.setFieldValue(["flag", "is_service_required"], isAllowed)
  }

  // Initialize

  const vendorServiceMap = Object.entries(VENDOR_MAP).reduce((m1, [vendor, vendorMap]) => {
    if (!vendorMap.service_map) return m1;
    m1[vendor] = Object
      .entries(vendorMap.service_map)
      .reduce((m2, [service, serviceObj]) => {
        if (!!serviceObj.default) initialValues._service_map[vendor] = { [service]: true };
        m2[service] = serviceObj.name;
        return m2;
      }, {})
    return m1;
  }, {});

  initialValues.customer_no = user.acct_no;

  // Refresh

  const refreshFromSpCityOptionList = async () => {
    setFromSpOptionList([])
    setFromCityOptionList([])
    setFromSpCityOptionMap([])
    form.setFieldValue(["from", "sp_code"], "")
    form.setFieldValue(["from", "city"], "")

    const countryA2 = form.getFieldValue(["from", "country_a2"])
    const postalCode = form.getFieldValue(["from", "postal_code"])?.trim(" ", "")

    if (!postalCode || postalCode == "" || postalCode == "N/A") return
    const [spOptionList, spCityOptionMap] = await getSpCityOption(countryA2, postalCode)
    setFromSpOptionList(spOptionList)
    setFromSpCityOptionMap(spCityOptionMap)
  }

  const refreshFromCityOptionList = async () => {
    setFromCityOptionList([])
    form.setFieldValue(["from", "city"], "")
    const spCode = form.getFieldValue(["from", "sp_code"])
    const cityOptionList = fromSpCityOptionMap[spCode] || []
    setFromCityOptionList(cityOptionList)
  }

  const refreshToSpCityOptionList = async () => {
    setToSpOptionList([])
    setToCityOptionList([])
    setToSpCityOptionMap([])
    form.setFieldValue(["to", "sp_code"], "")
    form.setFieldValue(["to", "city"], "")

    const countryA2 = form.getFieldValue(["to", "country_a2"])
    const postalCode = form.getFieldValue(["to", "postal_code"])?.trim(" ", "")

    if (!postalCode || postalCode == "" || postalCode == "N/A") return
    const [spOptionList, spCityOptionMap] = await getSpCityOption(countryA2, postalCode)
    setToSpOptionList(spOptionList)
    setToSpCityOptionMap(spCityOptionMap)
  }

  const refreshToCityOptionList = async () => {
    setToCityOptionList([])
    form.setFieldValue(["to", "city"], "")
    const spCode = form.getFieldValue(["to", "sp_code"])
    const cityOptionList = toSpCityOptionMap[spCode] || []
    setToCityOptionList(cityOptionList)
  }

  const getSpCityOption = async (countryCode, postalCode) => {
    let req = { "country_a2": countryCode, "postal_code": postalCode, }
    let resp = await addressService.listSpCity(req, "user");
    let spOptionList = []
    let spCityOptionMap = {}
    for (const option of (resp || [])) {
      if (!option.sp_code || !option.city) continue;
      let cityOptionList = spCityOptionMap[option.sp_code] || []
      if (cityOptionList.length <= 0) spOptionList.push({ label: option.sp_code, value: option.sp_code, key: option.sp_code })
      cityOptionList.push({ label: option.city, value: option.city, key: option.city })
      spCityOptionMap[option.sp_code] = cityOptionList
    }
    return [spOptionList, spCityOptionMap]
  }

  // Validator

  const validateService = async () => {
    const vendorServiceMap = form.getFieldsValue()._service_map
    for (const [vendor, serviceMap] of Object.entries(vendorServiceMap)) {
      for (const [service, checked] of Object.entries(serviceMap)) {
        if (!!checked) return true
      }
    }

    message.error("Shipment: minimum 1")
    return false;
  }

  return (
    <>
      <div className='row'>
        <div className='col-xxl-7'>
          <Form
            form={form}
            initialValues={initialValues}
            onValuesChange={() => { setQuotationList([]) }}
            rules={[]}
          >
            <div className='row'>
              <div className='col-xxl-12'>
                <Card bordered={false} className='mb-3 card-shadow'>
                  <Form.Item
                    label="Customer No."
                    name="customer_no"
                    rules={[RULES.required, RULES.customerNo]}
                  >
                    <Input disabled={user?.config?.allow_other_shipme_acct != true} />
                  </Form.Item>
                </Card>
              </div>
            </div>
            <div className='row' key="address">
              <div className='col-xxl-6 col-md-6'>
                <Card title="Shipper Information (寄件信息)" bordered={false} className='mb-3 card-shadow'>
                  <div className="row" key="address-from">
                    <div className="col-xxl-12">
                      <Form.Item
                        label="Country"
                        name={["from", "country_a2"]}
                        className='mb-2'
                        rules={[RULES.required]}
                      >
                        <Select
                          showSearch
                          size='small'
                          options={[
                            { value: "", label: "-- SELECT --" },
                            ...Object.entries(countries.countries).map(([alpha2, country], i) => {
                              return { label: `${alpha2} - ${country.name}`, value: alpha2, key: alpha2 }
                            })
                          ]}
                          onChange={() => {
                            const countryA2 = form.getFieldValue("from", "country_a2")
                            if (countryA2 != fromCountryCode && form.getFieldValue("from", "postal_code")) {
                              setFromCountryCode(countryA2)
                              refreshFromSpCityOptionList()
                            }
                          }}
                        />
                      </Form.Item>
                    </div>

                    <div className="col-xxl-12">
                      <Form.Item
                        label="Postal Code"
                        name={["from", "postal_code"]}
                        className='mb-2'
                        rules={isServiceAllowed ? [RULES.required] : []}
                        onChange={refreshIsServiceAllowed}
                      >
                        <Input size='small' placeholder="input 'N/A' if not applicable"
                          onBlur={() => {
                            const postalCode = form.getFieldValue("from", "postal_code")
                            if (postalCode != fromPostalCode && postalCode) {
                              setFromPostalCode(postalCode)
                              refreshFromSpCityOptionList()
                            }
                          }}
                        />
                      </Form.Item>
                    </div>

                    {
                      !!isServiceAllowed ? <>
                        <div className="col-xxl-12">
                          <Form.Item
                            label="State/Province Code (州/省代碼)"
                            name={["from", "sp_code"]}
                            rules={[]}
                            className='mb-2'
                          >
                            <AutoComplete
                              placeholder="e.g. AL, CA, NY, etc."
                              options={fromSpOptionList}
                              filterOption={FILTER_OPTION.autoComplete}
                              onChange={refreshFromCityOptionList}
                            />
                          </Form.Item>
                        </div>

                        <div className="col-xxl-12">
                          <Form.Item
                            label="City (城市)"
                            name={["from", "city"]}
                            rules={[RULES.charMax30, RULES.charOnlyAlphabetSpace]}
                            className='mb-2'
                          >
                            <AutoComplete
                              size='small'
                              options={fromCityOptionList}
                            />
                          </Form.Item>
                        </div>

                        <div className="col-xxl-12">
                          <Form.Item
                            label="Residential"
                            size='small'
                            name={["from", "is_residential"]}
                            rules={[]}
                            valuePropName="checked"
                          >
                            <Checkbox />
                          </Form.Item>
                        </div>


                        <div className="col-xxl-12">
                          <Form.Item
                            label="Duty & Tax (Pay By)"
                            name={["tax_and_duty", "type"]}
                            rules={[RULES.required]}
                            className='mb-2'
                          >
                            <Select
                              showSearch
                              size='small'
                              options={[
                                defaultOption,
                                { value: "shipper", label: "Shipper", key: "duty-tax-shipper" },
                                { value: "consignee", label: "Consignee", key: "duty-tax-consignee" },
                                { value: "third_party", label: "3rd Party", key: "duty-tax-third-party" },
                              ]}
                            />
                          </Form.Item>
                        </div>
                      </> : <></>
                    }
                  </div>
                </Card>
              </div>

              <div className='col-xxl-6 col-md-6'>
                <Card title="Receiver Information (收件信息)" bordered={false} className='mb-3 card-shadow'>
                  <div className="row" key="address-to">
                    <div className="col-xxl-12">
                      <Form.Item
                        label="Country"
                        name={["to", "country_a2"]}
                        className='mb-2'
                        rules={[RULES.required]}
                      >
                        <Select
                          showSearch
                          size='small'
                          options={[
                            defaultOption,
                            ...Object.entries(countries.countries).map(([alpha2, country], i) => {
                              return { label: `${alpha2} - ${country.name}`, value: alpha2, key: `to-country-${alpha2}` }
                            }),
                          ]}
                          onChange={() => {
                            const countryCode = form.getFieldValue("to", "country_a2")
                            if (countryCode != fromCountryCode && countryCode) {
                              setToCountryCode(countryCode)
                              refreshToSpCityOptionList()
                            }
                          }}
                        />
                      </Form.Item>
                    </div>

                    <div className="col-xxl-12">
                      <Form.Item
                        label="Postal Code"
                        name={["to", "postal_code"]}
                        className='mb-2'
                        rules={isServiceAllowed ? [RULES.required] : []}
                        onChange={refreshIsServiceAllowed}
                      >
                        <Input size='small' placeholder="input 'N/A' if not applicable"
                          onBlur={() => {
                            const postalCode = form.getFieldValue("to", "postal_code")
                            if (postalCode != toPostalCode && postalCode) {
                              setToPostalCode(postalCode)
                              refreshToSpCityOptionList()
                            }
                          }}
                        />
                      </Form.Item>
                    </div>


                    {
                      !!isServiceAllowed ? <>
                        <div className="col-xxl-12">
                          <Form.Item
                            label="State/Province Code (州/省代碼)"
                            name={["to", "sp_code"]}
                            rules={[]}
                            className='mb-2'
                          >
                            <AutoComplete
                              placeholder="e.g. AL, CA, NY, etc."
                              options={toSpOptionList}
                              filterOption={FILTER_OPTION.autoComplete}
                              onChange={refreshToCityOptionList}
                            />
                          </Form.Item>
                        </div>

                        <div className="col-xxl-12">
                          <Form.Item
                            label="City (城市)"
                            name={["to", "city"]}
                            rules={[RULES.charMax30, RULES.charOnlyAlphabetSpace]}
                            className='mb-2'
                          >
                            <AutoComplete
                              size='small'
                              options={toCityOptionList}
                            />
                          </Form.Item>
                        </div>

                        <div className="col-xxl-12">
                          <Form.Item
                            label="Residential"
                            name={["to", "is_residential"]}
                            rules={[]}
                            valuePropName="checked"
                          >
                            <Checkbox />
                          </Form.Item>
                        </div>
                      </> : <></>
                    }
                  </div>
                </Card>
              </div>
            </div>

            <Card title={`Packages (KG / CM)`} bordered={false} className='mb-3 card-shadow'>
              <Form.List
                name="package_list"
                rules={[RULES.required]}
              >{(fields, { add, remove }, { errors }) => {
                return (<>
                  <Table
                    className='mb-3'
                    scroll={{ x: true }}
                    pagination={false}
                    dataSource={fields}
                    columns={[
                      {
                        title: '',
                        key: 'delete',
                        render: (_, field) => <MinusCircleOutlined onClick={() => remove(field.name)} />,
                      },
                      {
                        title: 'No.',
                        key: 'no.',
                        render: (_, field) => (<>{field.name + 1}</>),
                      },
                      {
                        title: 'Weight (重)',
                        key: 'weight',
                        render: (_, field) => (
                          <Form.Item
                            {...field}
                            name={[field.name, 'weight']}
                            rules={[RULES.numPositive]}
                            className='mb-2'
                          >
                            <InputNumber size='small' />
                          </Form.Item>
                        )
                      },
                      {
                        title: 'Length (長)',
                        key: 'length',
                        render: (_, field) => (
                          <Form.Item
                            {...field}
                            name={[field.name, 'length']}
                            rules={[RULES.numPositive]}
                            className='mb-2'
                          >
                            <InputNumber size='small' />
                          </Form.Item>
                        )
                      },
                      {
                        title: 'Width (闊)',
                        key: 'width',
                        render: (_, field) => (
                          <Form.Item
                            {...field}
                            name={[field.name, 'width']}
                            rules={[RULES.numPositive]}
                            className='mb-2'
                          >
                            <InputNumber size='small' />
                          </Form.Item>
                        )
                      },
                      {
                        title: 'Height (高)',
                        key: 'height',
                        render: (_, field) => (
                          <Form.Item
                            {...field}
                            name={[field.name, 'height']}
                            rules={[RULES.numPositive]}
                            className='mb-2'
                          >
                            <InputNumber size='small' />
                          </Form.Item>
                        )
                      },
                      {
                        title: 'Quantity (數量)',
                        key: 'quantity',
                        render: (_, field) => (
                          <Form.Item
                            {...field}
                            name={[field.name, 'quantity']}
                            rules={[RULES.numPositive]}
                            className='mb-2'
                          >
                            <InputNumber size='small' />
                          </Form.Item>
                        )
                      },
                    ]}
                  />
                  <Form.Item>
                    <Button type="dashed" onClick={() => {
                      add({ quantity: 1 })
                    }} block icon={<PlusOutlined />}>
                      Add
                    </Button>
                  </Form.Item>
                  {errors?.length >= 1 ? <Form.Item><div className='ant-form-item-explain-error'>{errors[0]}</div></Form.Item> : <></>}
                </>)
              }}
              </Form.List>
            </Card>


            <div className="row">
              <div className='col-xxl-6 col-md-6'>
                <Card title="Shipment (運輸)" bordered={false} className='mb-3 card-shadow'>
                  {Object.entries(vendorServiceMap).map(([vendor, serviceMap]) => {
                    return <div key={`shipment-${vendor}`}>
                      <label className="form-label">{vendor?.toUpperCase()}</label>
                      {Object.entries(serviceMap).map(([service, name]) => {
                        return <div key={`shipment-${vendor}-${service}`}>
                          <Form.Item
                            name={["_service_map", vendor, service]}
                            rules={[]}
                            valuePropName="checked"
                          >
                            <Checkbox>{name}</Checkbox>
                          </Form.Item>
                        </div>
                      })}
                      <div className='mb-2' />
                    </div>
                  })}
                </Card>
              </div >


              <div className='col-xxl-6 col-md-6'>
                <Card title="Service (服務)" bordered={false} className='mb-3 card-shadow'>
                  {
                    !!isServiceAllowed ? <>
                      <div className="row" key="services-signature">
                        <div className="col-xxl-12">
                          <Form.Item
                            label="Signature"
                            name={["additional", "signature_type"]}
                            rules={[]}
                            className='mb-2'
                          >
                            <Select showSearch size='small' options={[
                              { value: "", label: "Not Required", key: "signature-none" },
                              { value: "1", label: "Signature Required", key: "signature-required" },
                              { value: "2", label: "Adult Signature Required", key: "signature-adult" },
                            ]} />
                          </Form.Item>
                        </div>
                      </div>
                      <div className="row" key="services-lithium-cells">
                        <div className="col-xxl-12">
                          <Form.Item
                            label="Lithium Cells/Batteries"
                            name={["additional", "lithium_cells"]}
                            rules={[]}
                            className='mb-2'
                          >
                            <Select showSearch size='small' options={[
                              { value: "", label: "N/A", key: "lithium-none" },
                              { value: "pi966_2", label: "PI966 - Sec II: packed with equipment", key: "lithium-pi966" },
                              { value: "pi967_2", label: "PI967 - Sec II: contained in equipment", key: "lithium-pi967" },
                            ]} />
                          </Form.Item>
                        </div>
                      </div>
                      <div className="row" key="services-direct-delivery">
                        <div className="col-xxl-12">
                          <Form.Item
                            label={
                              <>
                                <Popover placement="topLeft" content={
                                  <p>
                                    'Direct Delivery' shipments are only <br />
                                    delivered to the address on the shipping <br />
                                    label and may not be rerouted, redirected <br />
                                    or delivered to an alternate address. <br />
                                    (Currently only supported by UPS)
                                  </p>
                                }>
                                  <InfoCircleOutlined />
                                </Popover>&nbsp;
                                Direct Delivery <strong>&nbsp;(UPS Only)</strong>
                              </>
                            }
                            name={["additional", "is_direct_delivery_only"]}
                            rules={[]}
                            className='mb-2'
                            valuePropName="checked"
                          >
                            <Checkbox size='small' />
                          </Form.Item>
                        </div>
                      </div>
                    </> : <>
                      <p style={{ color: "red" }}>Please enter your postal/zip code to get a more detailed quote on the delivery charges.</p>
                    </>
                  }
                </Card>
              </div>
            </div>


            <div className="mt-3">
              {isLoading ? <Loader /> :
                <button
                  type="submit"
                  className="btn btn-primary mb-3"
                  disabled={isLoading}
                  onClick={async () => {
                    setIsLoading(true)
                    try {
                      await form.validateFields()

                      const isServiceValid = await validateService()
                      if (!isServiceValid) return

                      let values = form.getFieldsValue()

                      const vendorServiceMap = values._service_map
                      delete values._service_map
                      const req = Object.entries(vendorServiceMap).reduce((arr, [vendor, serviceMap]) => {
                        Object.entries(serviceMap).forEach(([service, checked]) => {
                          if (!!checked) arr.push({ ...values, service: { vendor: vendor, service: service } })
                        })
                        return arr
                      }, [])

                      const resp = await shipmentOrderService.quoteByRateCard(req)
                      setQuotationList(resp)
                    } finally {
                      setIsLoading(false)
                    }
                  }}
                >
                  Quote
                </button>
              }
            </div>
            <Form.Item name={["flag", "is_tint_required"]}><input hidden={true} /></Form.Item>
            <Form.Item name={["flag", "is_service_required"]}><input hidden={true} /></Form.Item>
          </Form >
        </div>
        <div className="col-xxl-5">
          {
            quotationList?.map((quotation, i) => getQuotationCard({ quotation, form, i }))
          }
        </div>
      </div>
    </>
  );
}

function getQuotationCard({ quotation, form, i }) {
  const vendorMap = VENDOR_MAP[quotation.service.vendor]

  let message = ""
  if (!!quotation.error) {
    try {
      const err = Array.isArray(quotation.error?.message?.errors) ? quotation.error.message.errors[0].message : quotation.error.message
      const code = (err.match(/\[(\d+)\]/) || [err])[1];
      message = code == "0401" ? "Unsupported (Please contact Shipme if necessary)" : err
    } catch (e) {
      console.log(e)
    }

    return <div className='row' key={`quotation-${i}`}>
      <div className='col-xxl-12'>
        <div className="card">
          <div className="card-body">
            <Row align="middle">
              <Col xs={4}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <img src={vendorMap.logo} className="" style={{
                    height: '100%',
                    width: '100%',
                    maxWidth: '90px',
                    maxHeight: '90px',
                    objectFit: 'contain',
                    paddingRight: '10px',
                  }} />
                </div>
              </Col>
              <Col xs={20}>
                <h5 className="card-title">
                  {vendorMap.name} - {vendorMap.service_map[quotation.service.service].name}
                </h5>
                <div className="d-flex justify-content-between mt-3">
                  <div className="text-start">{message}</div>
                  <div className="text-end"></div>
                </div>
              </Col>
            </Row>
          </div>
        </div>
      </div>
    </div>
  }

  const tndType = form.getFieldValue(["tax_and_duty", "type"])

  return <>
    <div className='row' key={`quotation-${i}`}>
      <div className='col-xxl-12'>
        <div className="card">
          <div className="card-body">
            <Row align="middle">
              <Col xs={4}>
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                  <img src={vendorMap.logo} className="" style={{
                    height: '100%',
                    width: '100%',
                    maxWidth: '90px',
                    maxHeight: '90px',
                    objectFit: 'contain',
                    paddingRight: '10px',
                  }} />
                </div>
              </Col>
              <Col xs={20}>
                <Row>
                  <Col xs={24} md={12}>
                    <h5 className="card-title">
                      {vendorMap.name} - {vendorMap.service_map[quotation.service.service].name}
                    </h5>
                  </Col>
                  <Col xs={24} md={12}>
                    {
                      !!quotation.tint ? <h5 className="card-title">
                        <div className="text-end">
                          <p className="mb-0">
                            <span className="text-dark">Estimated Delivery Date:</span>
                          </p>
                          <p className="mb-0">
                            <span className="text-dark">{quotation.tint.date} ({quotation.tint.daysFrom == quotation.tint.daysTo ? quotation.tint.daysFrom : `${quotation.tint.daysFrom}-${quotation.tint.daysTo}`} days)</span>
                          </p>
                        </div>
                      </h5> : <></>
                    }
                  </Col>
                </Row>

                <div className="d-flex justify-content-between mt-3">
                  <div className="text-start">
                    <div className="flex-grow-1">
                      <p className="mb-0">
                        <span className="text-dark">{quotation.unit.currency} {new BigNumber(quotation.breakdown.base).plus(quotation.breakdown.pss).toNumber()}</span> - FRIEGHT
                      </p>
                      <p className="mb-0">
                        <span className="text-dark">{quotation.unit.currency} {quotation.breakdown.fuel}</span> - FUEL SURCHARGE
                      </p>
                      {
                        quotation.service.vendor == "fedex" && tndType == "shipper" ?
                          <p className="mb-0">
                            <span className="text-dark">Depends on FedEx</span> - DUTY & TAX SURCHARGES
                          </p> : <></>
                      }
                      {
                        quotation.breakdown.service_list.map(service => {
                          return getQuotationItem({ vendor: quotation.service.vendor, service })
                        })
                      }
                    </div>
                  </div>
                  <div className="text-end">
                    <p className="mb-0">
                      <strong style={{ fontSize: 'large' }}>{quotation.unit.currency} {quotation.price}</strong>
                    </p>
                    <p className="mb-0">
                      <span className="circle bg-success" /> Billable: {quotation.weight.billable} KG
                    </p>
                    <p className="mb-0">
                      <span className="circle bg-success" /> {quotation.additional.from_country_a2} -{">"} {quotation.additional.to_country_a2}
                    </p>
                    <p className="mb-0">
                      <span className="circle bg-success" /> Zone {quotation.additional.zone} ({quotation.additional.delivery_type})
                    </p>
                  </div>
                </div>
              </Col>
            </Row>
          </div>
        </div>
      </div>
    </div>
  </>
}

const ShipmentQuotationItemMap = {
  ups: {
    '541': "DIRECT DELIVERY ONLY",
    '121': "SIGNATURE REQUIRED",
    '378': "DUTY & TAX SURCHARGE",
    '270': "RESIDENTIAL DELIVERY",
  },
  dhl: {
    'SA': "SIGNATURE REQUIRED",
    'SD': "SIGNATURE REQUIRED",
    'DD': "DUTY & TAX SURCHARGE",
    'TK': "RESIDENTIAL DELIVERY",
  },
  fedex: {
    'SIGNATURE_OPTION': "SIGNATURE REQUIRED",
    'RESIDENTIAL_DELIVERY': "RESIDENTIAL DELIVERY",
  },
}

function getQuotationItem({ vendor, service }) {
  const vendorMap = ShipmentQuotationItemMap[vendor] || {}
  const name = vendorMap[service.code] || service.name.toUpperCase()

  // TODO: OMG consider unique key warning
  return <p className="mb-0">
    <span className="text-dark">{service.currency} {service.price}</span> - {name}
  </p>
}