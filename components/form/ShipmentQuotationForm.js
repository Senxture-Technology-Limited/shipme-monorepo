import { AutoComplete, Button, Card, Checkbox, Col, Form, Input, InputNumber, message, Popover, Row, Select, Table } from 'antd';
import Loader from "../elements/Loader";
import { useEffect, useState } from "react";
import { addressService } from '../../services/address.service';
import { VENDOR_MAP } from "../constants/vendor";
import countries from "countries-list";
import { FILTER_OPTION, RULES, USER_TYPE } from '../../services/constants';
import { InfoCircleOutlined, MinusCircleOutlined, PlusOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { shipmentOrderService } from '../../services/shipment.order.service';
import ShipmentQuotationCard from '../elements/ShipmentQuotationCard';
import { userService } from '../../services/user.service';
import { fileService } from '../../services/file.service';
import file from '../../utils/file';
import quotationHistoryService from '../../services/quotation.history.service';
import QuotationHistoryTable from '../elements/QuotationHistoryTable';
import { rateService } from '../../services/rate.service';
import moment from 'moment-timezone';
import { HK_POSTAL_CODE, invalidUsCaPostalMessage, isUsOrCa, isValidUsCaPostal, postalPlaceholder } from '../../utils/postal';
const BigNumber = require('bignumber.js');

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
  package_list: [{ quantity: 1 }],
  tax_and_duty: {
    type: ""
  },
  additional: {
    lithium_cells: "",
    is_direct_delivery_only: false,
    signature_type: "",
    declared_val: 0,
    package_type: "YOUR_PACKAGING",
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

const FUEL_VENDOR_LABELS = {
  ups: 'UPS',
  dhl: 'DHL',
  fedex: 'FedEx',
};

function getWeeklyFuel(list) {
  const thisMonday = parseInt(moment().startOf('isoWeek').format('YYYYMMDD'));
  const nextMonday = parseInt(moment().startOf('isoWeek').add(1, 'week').format('YYYYMMDD'));
  return {
    last_week: list.find(e => e.date < thisMonday) || null,
    this_week: list.find(e => e.date < nextMonday) || null,
    next_week: list.find(e => e.date >= nextMonday) || null,
  };
}

function formatFuelCell(entry) {
  if (!entry) return null;
  return {
    date: moment(entry.date?.toString(), 'YYYYMMDD').format('YYYY/MM/DD'),
    pct: new BigNumber(entry.percentage).times(100).toFixed(2) + '%',
  };
}

// Form

export default function ShipmentQuotationForm({ user }) {
  const [form] = Form.useForm();
  const [isLoading, setIsLoading] = useState(false);
  const [vendorFuelData, setVendorFuelData] = useState(null);

  useEffect(() => {
    rateService.getVendorFuelSurcharges('user').then(resp => {
      setVendorFuelData(resp);
    })
  }, []);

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
  const [quotationHistoryResp, setQuotationHistoryResp] = useState(null);
  const [compareQuotationHistory, setCompareQuotationHistory] = useState(null);

  const [isServiceAllowed, setIsServiceAllowed] = useState(false);
  const hasFedexDefault = Object.values(VENDOR_MAP.fedex?.service_map || {}).some(s => !!s.default);
  const [isFedexSelected, setIsFedexSelected] = useState(hasFedexDefault);

  const [tintWarning, setTintWarning] = useState(user?.config?.tint_warning || {});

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

  const postalCodeRules = (side) => {
    const rules = isServiceAllowed ? [RULES.required] : []
    rules.push({
      validator: (_, value) => {
        const countryA2 = form.getFieldValue([side, "country_a2"])
        const postalCode = (value || "").trim()
        if (!isUsOrCa(countryA2) || !postalCode || postalCode == "N/A") return Promise.resolve()
        if (!isValidUsCaPostal(countryA2, postalCode)) {
          return Promise.reject(new Error(invalidUsCaPostalMessage(countryA2)))
        }
        return Promise.resolve()
      },
    })
    return rules
  }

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

  const refreshQuotationHistory = (customer_no, page = 1) => {
    quotationHistoryService.
      list({ filter: { customer_no: customer_no }, pagination: { page: page, size: 5 } }).
      then((resp) => { setQuotationHistoryResp(resp) })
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

  // Save
  const saveServiceQuotation = async (serviceQuotation, credentialRating) => {
    let req = form.getFieldsValue()

    const vendorServiceMap = req._service_map
    delete req._service_map
    req.service_list = Object.entries(vendorServiceMap).reduce((arr, [vendor, serviceMap]) => {
      Object.entries(serviceMap).forEach(([service, checked]) => {
        if (!!checked) arr.push({ vendor: vendor, service: service })
      })
      return arr
    }, [])

    const q = { ...serviceQuotation }
    if (tintWarning[`${q.service.vendor};${q.service.service}`]) delete q.tint;
    await quotationHistoryService.save({ req: req, service_quotation_list: [q], credential_rating: credentialRating })
  }

  return (
    <>
      <div className='row'>
        <div className='col-xxl-7'>
          <Form
            form={form}
            initialValues={initialValues}
            onValuesChange={(changed) => {
              setQuotationList([])
              setQuotationHistoryResp(null)
              if (changed?._service_map?.fedex !== undefined) {
                const fedexMap = form.getFieldValue(["_service_map", "fedex"]) || {}
                setIsFedexSelected(Object.values(fedexMap).some(v => !!v))
              }
            }}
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
                          onChange={(countryA2) => {
                            if (countryA2 === "HK") {
                              form.setFieldValue(["from", "postal_code"], HK_POSTAL_CODE)
                            } else if (fromCountryCode === "HK" && form.getFieldValue(["from", "postal_code"]) === HK_POSTAL_CODE) {
                              form.setFieldValue(["from", "postal_code"], "")
                            }
                            setFromCountryCode(countryA2)
                            refreshIsServiceAllowed()
                            if (form.getFieldValue(["from", "postal_code"])) {
                              refreshFromSpCityOptionList()
                              form.validateFields([["from", "postal_code"]]).catch(() => {})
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
                        rules={postalCodeRules("from")}
                        onChange={refreshIsServiceAllowed}
                        validateTrigger="onBlur"
                      >
                        <Input size='small' placeholder={postalPlaceholder(fromCountryCode)}
                          onBlur={() => {
                            const postalCode = form.getFieldValue(["from", "postal_code"])?.trim()
                            if (postalCode) form.setFieldValue(["from", "postal_code"], postalCode)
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
                          onChange={(countryA2) => {
                            if (countryA2 === "HK") {
                              form.setFieldValue(["to", "postal_code"], HK_POSTAL_CODE)
                            } else if (toCountryCode === "HK" && form.getFieldValue(["to", "postal_code"]) === HK_POSTAL_CODE) {
                              form.setFieldValue(["to", "postal_code"], "")
                            }
                            setToCountryCode(countryA2)
                            refreshIsServiceAllowed()
                            if (form.getFieldValue(["to", "postal_code"])) {
                              refreshToSpCityOptionList()
                              form.validateFields([["to", "postal_code"]]).catch(() => {})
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
                        rules={postalCodeRules("to")}
                        onChange={refreshIsServiceAllowed}
                        validateTrigger="onBlur"
                      >
                        <Input size='small' placeholder={postalPlaceholder(toCountryCode)}
                          onBlur={() => {
                            const postalCode = form.getFieldValue(["to", "postal_code"])?.trim()
                            if (postalCode) form.setFieldValue(["to", "postal_code"], postalCode)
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
                  <ServiceOption
                    user={user}
                    vendorServiceMap={vendorServiceMap}
                    isTintWarningAllowed={!!user?.config?.is_admin_user}
                    tintWarning={tintWarning}
                    setTintWarning={setTintWarning}
                  />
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
                      {isFedexSelected && (
                        <div className="row" key="services-package-type">
                          <div className="col-xxl-12">
                            <Form.Item
                              label="Package Type (FedEx)"
                              name={["additional", "package_type"]}
                              rules={[]}
                              className='mb-2'
                            >
                              <Select size='small' options={
                                Object.entries(VENDOR_MAP.fedex.package_type_map).map(([value, obj]) => ({
                                  value: value,
                                  label: obj.name,
                                }))
                              } />
                            </Form.Item>
                          </div>
                        </div>
                      )}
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
                    setQuotationHistoryResp(null)
                    setCompareQuotationHistory(null)
                    try {
                      await form.validateFields()

                      const isServiceValid = await validateService()
                      if (!isServiceValid) return

                      let values = form.getFieldsValue()

                      const vendorServiceMap = values._service_map
                      delete values._service_map
                      const reqPackageType = values.additional?.package_type
                      const req = Object.entries(vendorServiceMap).reduce((arr, [vendor, serviceMap]) => {
                        Object.entries(serviceMap).forEach(([service, checked]) => {
                          if (!!checked) arr.push({
                            ...values,
                            service: { vendor: vendor, service: service },
                            package_type: vendor === "fedex" ? (reqPackageType || "YOUR_PACKAGING") : undefined,
                          })
                        })
                        return arr
                      }, [])

                      refreshQuotationHistory(values.customer_no)
                      const resp = await shipmentOrderService.quoteByRateCard(req)
                      setQuotationList([...resp])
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
          {vendorFuelData && (
            <Card bordered={false} className='mb-3 card-shadow'>
              <h6 className="mb-3">Fuel Surcharges</h6>
              <div className="table-responsive">
                <table className="table table-bordered table-sm mb-0">
                  <thead>
                    <tr>
                      <th>Vendor</th>
                      <th>Last Week</th>
                      <th>This Week</th>
                      <th>Next Week</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(FUEL_VENDOR_LABELS).map(vendor => {
                      const weekly = getWeeklyFuel(vendorFuelData[vendor] || []);
                      const lastWeek = formatFuelCell(weekly.last_week);
                      const thisWeek = formatFuelCell(weekly.this_week);
                      const nextWeek = formatFuelCell(weekly.next_week);
                      return (
                        <tr key={vendor}>
                          <td><strong>{FUEL_VENDOR_LABELS[vendor]}</strong></td>
                          <td style={{color: '#999'}}>
                            {lastWeek ? (<>
                              <span style={{fontSize: '0.8em'}}>{lastWeek.date}</span><br />
                              <span>{lastWeek.pct}</span>
                            </>) : '-'}
                          </td>
                          <td style={{fontWeight: 'bold', color: '#000'}}>
                            {thisWeek ? (<>
                              <span style={{fontSize: '0.8em'}}>{thisWeek.date}</span><br />
                              <span>{thisWeek.pct}</span>
                            </>) : '-'}
                          </td>
                          <td style={{color: '#d4a017'}}>
                            {nextWeek ? (<>
                              <span style={{fontSize: '0.8em'}}>{nextWeek.date}</span><br />
                              <span>{nextWeek.pct}</span>
                            </>) : <span className="text-muted" style={{fontStyle: 'italic'}}>Not Yet Announced</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
          {
            !!user?.config?.is_admin_user && !!quotationHistoryResp ? <>
              <QuotationHistoryTable
                quotationHistoryList={quotationHistoryResp?.list || []}
                pagination={quotationHistoryResp?.pagination}
                onPageChange={(page) => { refreshQuotationHistory(form.getFieldValue("customer_no"), page) }}
                onRowClick={(history) => { setCompareQuotationHistory(history) }}
              />
              <br />
            </> : null
          }
          {
            quotationList?.length > 0 ?
              <>
                {
                  quotationList?.map((quotation, i) =>
                    <div className='row' key={`quotation-${i}`}>
                      <div className='col-xxl-12'>
                        <div className="card">
                          <div className="card-body">
                            <ShipmentQuotationCard
                              user={user}
                              quotation={quotation}
                              setQuotation={(quotation) => {
                                const updatedQuotationList = [...quotationList];
                                updatedQuotationList[i] = quotation;
                                setQuotationList(updatedQuotationList);
                              }}
                              form={form}
                              i={i}
                              tintWarning={tintWarning}
                              history={compareQuotationHistory}
                              setHistory={setCompareQuotationHistory}
                              saveServiceQuotation={(quotation, credentialRating) => {
                                saveServiceQuotation(quotation, credentialRating).then(() => {
                                  refreshQuotationHistory(form.getFieldValue("customer_no"))
                                  message.success("Quotation saved successfully")
                                })
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }
              </> : <></>
          }
        </div>
      </div>
    </>
  );
}

function ServiceOption({ user, vendorServiceMap, isTintWarningAllowed, tintWarning, setTintWarning }) {
  if (!!isTintWarningAllowed) {
    return <>
      {
        Object.entries(vendorServiceMap).map(([vendor, serviceMap]) => {
          return <div key={`shipment-${vendor}`}>
            <Row>
              <Col span={4}>Tint Warn</Col>
              <Col span={20}><label className="form-label">{vendor?.toUpperCase()}</label></Col>
            </Row>
            {Object.entries(serviceMap).map(([service, name]) => {
              const checked = tintWarning[`${vendor};${service}`]
              return <div key={`shipment-${vendor}-${service}`}>
                <Row>
                  <Col span={4}>
                    <Checkbox
                      defaultChecked={checked}
                      onClick={(e) => {
                        tintWarning[`${vendor};${service}`] = e.target.checked;
                        setTintWarning(tintWarning);
                        userService.updateTintWarning(user.id, tintWarning);
                      }}
                    />
                  </Col>
                  <Col span={20}>
                    <Form.Item
                      name={["_service_map", vendor, service]}
                      rules={[]}
                      valuePropName="checked"
                    >
                      <Checkbox>{name}</Checkbox>
                    </Form.Item>
                  </Col>
                </Row>
              </div>
            })}
            <div className='mb-2' />
          </div>
        })
      }
    </>
  }

  return <>
    {
      Object.entries(vendorServiceMap).map(([vendor, serviceMap]) => {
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
      })
    }
  </>
}