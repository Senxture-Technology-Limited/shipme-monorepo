import moment from "moment";
import { ErrorMessage, Field, FieldArray, Form, Formik, } from "formik";
import Loader from "../elements/Loader";
import * as Yup from "yup";
import { useEffect, useRef, useState } from "react";
import countries from "countries-list";
import dayjs from 'dayjs';

import { addressService } from "../../services/address.service";
import { shipmentOrderService } from "../../services/shipment.order.service";
import { InboxOutlined } from '@ant-design/icons';
import { Upload, Button, Checkbox, Col, Collapse, List, Row, TimePicker, Select, Radio, message } from 'antd';
import { vendorService } from "../../services/vendor.service";
import { fileService } from "../../services/file.service";
import BigNumber from "bignumber.js";
const countryCallingCodeList = [...new Set(require('country-codes-list').all().map(a => a.countryCallingCode))].sort((a, b) => a.localeCompare(b));
const { Panel } = Collapse;
const { Dragger } = Upload;

const defaultInitialValues = {
  shipme_acct_no: "",

  shipper_country_a2: "",
  shipper_postcode: "",
  shipper_spcode: "",
  shipper_city: "",
  shipper_street: "",
  shipper_addr: "",
  shipper_is_residential: false,
  shipper_name: "",
  shipper_company_name: "",
  shipper_phone_country_code: "",
  shipper_phone_no: "",
  shipper_email: "",
  shipper_ref_no: "",

  receiver_country_a2: "",
  receiver_postcode: "",
  receiver_spcode: "",
  receiver_city: "",
  receiver_street: "",
  receiver_addr: "",
  receiver_is_residential: false,
  receiver_name: "",
  receiver_company_name: "",
  receiver_phone_country_code: "",
  receiver_phone_no: "",
  receiver_email: "",

  packages: [{ quantity: 1 }],

  pickup: {
    is_needed: true,
    pickup_point: "",
    total_weight: 0,
    instructions: "",
    date: null,
    ready_time: null,
    close_time: null,
  },

  invoice: {
    is_needed: false,
    export_reason: "SALE",
    ccy: "HKD",
    products: [{
      no_of_unit: 1,
      unit_measurement: "PC",
      origin_country_a2: "HK",
    }],
  },

  vendor_service: "ups;65",
  spec_good_desc: "",
  declared_val_amt: 0,
  declared_val_ccy: "HKD",
  ioss_no: "",
  tnd_pay_by: "consignee",
  tnd_pay_by_acct: "",
  signature_type: "",
};

const validationSchema = Yup.object().shape({
  shipme_acct_no: Yup.string().required("required").matches(/^00[A-Z]\d{3}$/, { message: 'invalid shipme account number' }),

  shipper_country_a2: Yup.string().required("required"),
  shipper_street: Yup.string().max(35, 'max: 35 characters, including space').required("required"),
  shipper_addr: Yup.string().max(35, 'max: 35 characters, including space').required("required"),
  shipper_addr_2: Yup.string().max(35, 'max: 35 characters, including space').nullable(),
  shipper_city: Yup.string().max(30, 'max: 30 characters, including space').matches(/^[a-zA-Z\s]+$/, { message: 'only allow English and space' }),
  shipper_postcode: Yup.string().nullable().required("required"),
  shipper_company_name: Yup.string().required("required").max(35, 'max: 35 characters, including space').matches(/^[a-zA-Z\d\s]+$/, { message: 'only allow alphabets, number, and space' }),
  shipper_name: Yup.string().required("required").max(35, 'max: 35 characters, including space'),
  shipper_email: Yup.string().email("invalid email"),
  shipper_phone_country_code: Yup.string().required("required"),
  shipper_phone_no: Yup.string().matches(/^[0-9]{1,}?$/, 'invalid phone number').required("required"),

  receiver_country_a2: Yup.string().required("required"),
  receiver_street: Yup.string().max(35, 'max: 35 characters, including space').required("required"),
  receiver_addr: Yup.string().max(35, 'max: 35 characters, including space').required("required"),
  receiver_addr_2: Yup.string().nullable().max(35, 'max: 35 characters, including space').nullable(),
  receiver_city: Yup.string().max(30, 'max: 30 characters, including space').matches(/^[a-zA-Z\s]+$/, { message: 'only allow English and space' }),
  receiver_postcode: Yup.string().required("required"),
  receiver_company_name: Yup.string().required("required").max(35, 'max: 35 characters, including space').matches(/^[a-zA-Z\d\s]+$/, { message: 'only allow alphabets, number, and space' }),
  receiver_name: Yup.string().required("required").max(35, 'max: 35 characters, including space'),
  receiver_email: Yup.string().email("invalid email"),
  receiver_phone_country_code: Yup.string().required("required"),
  receiver_phone_no: Yup.string().matches(/^[0-9]{1,}?$/, 'invalid phone number').required("required"),

  vendor_service: Yup.string().required("required"),
  spec_good_desc: Yup.string().required("required"),
});

function ShipmentOrderCreateForm({ user, userConfig, onSubmit, lang = 'en' }) {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const currencyList = Intl.supportedValuesOf("currency");

  userConfig = userConfig || {};
  const userVendorServiceConfig = userConfig.vendor_service || {};
  const allowedVendorService = Object.entries(vendorServiceMap).filter(([key, value]) => { return userVendorServiceConfig[key] == true });
  if (!allowedVendorService || allowedVendorService.length <= 0) {
    message.error("No service available");
    return null;
  }

  const [pickupDate, setPickupDate] = useState(null);
  const [allowedTime, setAllowedTime] = useState(null);
  const [pickupReadyTime, setPickupReadyTime] = useState(null);
  const [pickupCloseTime, setPickupCloseTime] = useState(null);

  const [userAddressList, setUserAddressList] = useState([]);

  const formikRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false)

  const spCodeMap = addressService.getSpCodeMap()
  let [fromCountryCode, setFromCountryCode] = useState("");
  let [toCountryCode, setToCountryCode] = useState("");
  let [quotation, setQuotation] = useState(null);
  let [isInvoiceNeeded, setIsInvoiceNeeded] = useState(false);
  let [isInvoiceSelfUpload, setIsInvoiceSelfUpload] = useState(false);
  let [selfUploadInvoice, setSelfUploadInvoice] = useState(null);
  let [isPickupNeeded, setIsPickupNeeded] = useState(true);
  let [isPickupAvailable, setIsPickupAvailable] = useState(true);

  const validatePackages = async (values) => {
    if (values.packages.length <= 0) {
      message.error("Minimum: 1 package")
      return false;
    }

    for (let i = 0; i < values.packages.length; i++) {
      let pkg = values.packages[i]
      if (!pkg.weight || pkg.weight <= 0) {
        message.error("Weight must be positive")
        return false;
      }
      if (!pkg.length || pkg.length <= 0) {
        message.error("Length must be positive")
        return false;
      }
      if (!pkg.width || pkg.width <= 0) {
        message.error("Width must be positive")
        return false;
      }
      if (!pkg.height || pkg.height <= 0) {
        message.error("Height must be positive")
        return false;
      }
      if (!pkg.quantity || pkg.quantity <= 0) {
        message.error("Quantity must be positive")
        return false;
      }
    };

    return true;
  }

  const validatePickup = async (values) => {
    if (!isPickupNeeded) {
      values.pickup.is_needed = false
      return true;
    }

    let now = moment();
    if (now.day() != pickupDate.day() || pickupReadyTime.isBefore(now)) {
      message.error("Pickup date is outdated, page is refreshed")
      refreshPickupDate()
      return
    }

    if (pickupCloseTime.isBefore(moment(pickupReadyTime).add(6, 'hours'))) {
      message.error("Pickup close time at least 6 hours after ready time")
      return false;
    }

    let pickup = values.pickup
    pickup.pickup_date = pickupDate.format("YYYYMMDD")
    pickup.ready_time = pickupReadyTime.format("HHmm")
    pickup.close_time = pickupCloseTime.subtract(1, 'minutes').format("HHmm")

    pickup.company_name = values.shipper_company_name
    pickup.address_line = [values.shipper_addr, values.shipper_addr_2, values.shipper_street].join(", ")
    pickup.shipper_city = values.shipper_city
    pickup.shipper_country_a2 = values.shipper_country_a2
    pickup.shipper_spcode = values.shipper_spcode
    pickup.shipper_postcode = values.shipper_postcode
    pickup.is_residential = values.shipper_is_residential
    pickup.phone_no = values.shipper_phone_no
    pickup.phone_country_code = values.shipper_phone_country_code

    const [_, service] = values.vendor_service?.split(";")
    pickup.pieces = [
      {
        vendor_service: service,
        quantity: values.packages.length,
        receiver_country_a2: values.receiver_country_a2,
      }
    ]

    pickup.weight_unit = "KGS"
    pickup.total_weight = getTotalWeightFromPkg(values.packages)

    pickup.is_overweight = false
    for (let i in values.packages) {
      let pkg = values.packages[i]
      if (isMetric()) {
        if (pkg.weight > 32) values.is_overweight = true
      } else {
        if (pkg.weight > 70) pickup.is_overweight = true
      }

      if (pickup.is_overweight) break
    }

    values.pickup = pickup
    return true;
  }

  const validateInvoice = async (values) => {
    if (isInvoiceSelfUpload) {
      if (!selfUploadInvoice) {
        message.error("Please upload invoice");
        return false;
      }

      let resp = await fileService.upload(selfUploadInvoice, 'user')
      let file = resp.data[0]
      values.invoice = { ...values.invoice, upload_file_id: file.id }
      console.log(values)
    }

    return true;
  }

  const getTotalWeightFromPkg = (pkgs) => {
    let total = pkgs.reduce((sum, pkg) => {
      return pkg.weight ? BigNumber.sum(sum, new BigNumber(pkg.weight)) : sum
    }, new BigNumber(0))

    if (total.isNaN()) total = new BigNumber(0)

    total = isMetric() ? total : total.multipliedBy(new BigNumber(0.453592).toFixed(1))
    return total.toNumber();
  }

  const refreshPickupDate = (values) => {
    const now = moment();
    setPickupDate(now)

    let defaultReadyTime = moment(now).add(15 - (now.minutes() % 15), "minutes");
    console.log(defaultReadyTime)
    let defaultCloseTime = moment(defaultReadyTime).add(6, 'hours');

    if (defaultCloseTime.day() != now.day() || now.day() == 0) {
      setIsPickupNeeded(false)
      setIsPickupAvailable(false)
      return
    }

    setPickupReadyTime(defaultReadyTime)
    setPickupCloseTime(defaultCloseTime)
    setAllowedTime(defaultReadyTime)
  }

  const isMetric = () => {
    return !["MM", "US", "LR"].includes(fromCountryCode.toUpperCase())
  }

  const refreshAddressList = (tag) => {
    addressService
      .getUserAddressList({ userId: user.id, userType: 'user', tag: tag == user.acct_no ? null : tag })
      .then((resp) => { setUserAddressList(resp.data || []) })
  }

  useEffect(() => {
    if (!pickupDate) refreshPickupDate()
    if (userAddressList.length <= 0) refreshAddressList(user.acct_no)
  }, [])

  const initialValues = { ...defaultInitialValues }
  initialValues.vendor_service = allowedVendorService[0][0]
  initialValues.shipme_acct_no = user.acct_no

  return (
    <>
      <Formik
        innerRef={formikRef}
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={async (fields) => {
          setIsLoading(true);
          try {
            let v = { ...fields }

            let isPackageValid = await validatePackages(v)
            if (!isPackageValid) return

            v.quotationPriceAmt = quotation?.priceAmt

            let isPickupValid = await validatePickup(v)
            if (!isPickupValid) return

            let isInvoiceValid = await validateInvoice(v)
            if (!isInvoiceValid) return
            console.log(v)

            let resp = await shipmentOrderService.create(v, 'user')
            onSubmit(resp)

            let toCreate = []
            let shipperAddress = `${v.shipper_country_a2},${v.shipper_postcode},${v.shipper_spcode},${v.shipper_city},${v.shipper_street},${v.shipper_addr},${v.shipper_addr_2},${v.shipper_is_residential},${v.shipper_company_name},${v.shipper_name},${v.shipper_email},${v.shipper_phone_country_code},${v.shipper_phone_no}`
            let isShipperAddressExsisted = false
            let receiverAddress = `${v.receiver_country_a2},${v.receiver_postcode},${v.receiver_spcode},${v.receiver_city},${v.receiver_street},${v.receiver_addr},${v.receiver_addr_2},${v.receiver_is_residential},${v.receiver_company_name},${v.receiver_name},${v.receiver_email},${v.receiver_phone_country_code},${v.receiver_phone_no}`
            let isReceiverAddressExsisted = false

            for (let i in userAddressList) {
              let data = userAddressList[i]
              let address = data.attributes
              let flattenAddress = `${address.country_a2},${address.postcode},${address.spcode},${address.city},${address.street},${address.line_1},${address.line_2},${address.is_residential},${address.company},${address.name},${address.email},${address.phone_country},${address.phone}`
              isShipperAddressExsisted = isShipperAddressExsisted || (shipperAddress == flattenAddress)
              isReceiverAddressExsisted = isReceiverAddressExsisted || (receiverAddress == flattenAddress)

              if (isShipperAddressExsisted && isReceiverAddressExsisted) break;
            }

            if (!isShipperAddressExsisted) toCreate.push({
              country_a2: v.shipper_country_a2,
              postcode: v.shipper_postcode,
              spcode: v.shipper_spcode,
              city: v.shipper_city,
              street: v.shipper_street,
              line_1: v.shipper_addr,
              line_2: v.shipper_addr_2,
              is_residential: v.shipper_is_residential,
              company: v.shipper_company_name,
              name: v.shipper_name,
              email: v.shipper_email,
              phone_country: v.shipper_phone_country_code,
              phone: v.shipper_phone_no,
              tag: v.shipme_acct_no,
            })

            if (!isReceiverAddressExsisted) toCreate.push({
              country_a2: v.receiver_country_a2,
              postcode: v.receiver_postcode,
              spcode: v.receiver_spcode,
              city: v.receiver_city,
              street: v.receiver_street,
              line_1: v.receiver_addr,
              line_2: v.receiver_addr_2,
              is_residential: v.receiver_is_residential,
              company: v.receiver_company_name,
              name: v.receiver_name,
              email: v.receiver_email,
              phone_country: v.receiver_phone_country_code,
              phone: v.receiver_phone_no,
              tag: v.shipme_acct_no,
            })

            addressService.batchCreate({
              userId: user.id,
              addressList: toCreate,
              userType: 'user',
            })
          } finally {
            setIsLoading(false);
          }
        }}
      >
        {({ errors, status, touched, values, validateForm, setFieldValue, setErrors, setTouched }) => (
          <Form>
            <Collapse className="mb-1">
              <Panel header="Addresses" key="address">
                <Row>
                  <Col span={24} offset={0} className="mb-1">
                    <List
                      bordered
                      dataSource={userAddressList}
                      renderItem={(data) => {
                        let address = data.attributes
                        return <List.Item>
                          {address.name},{address.company},{address.country_a2},{address.city},{address.line_1},{address.line_2},{address.street} &nbsp;
                          <Button
                            onClick={() => {
                              setFieldValue('shipper_name', address.name)
                              setFieldValue('shipper_company_name', address.company)
                              setFieldValue('shipper_addr', address.line_1)
                              setFieldValue('shipper_addr_2', address.line_2)
                              setFieldValue('shipper_street', address.street)
                              setFieldValue('shipper_city', address.city)
                              setFieldValue('shipper_country_a2', address.country_a2)
                              setFieldValue('shipper_spcode', address.spcode)
                              setFieldValue('shipper_postcode', address.postcode)
                              setFieldValue('shipper_is_residential', address.is_residential)
                              setFieldValue('shipper_phone_no', address.phone)
                              setFieldValue('shipper_phone_country_code', address.phone_country)
                              setFieldValue('shipper_email', address.email)
                            }}
                          >Fill Shipper</Button>
                          <Button
                            onClick={() => {
                              setFieldValue('receiver_name', address.name)
                              setFieldValue('receiver_company_name', address.company)
                              setFieldValue('receiver_addr', address.line_1)
                              setFieldValue('receiver_addr_2', address.line_2)
                              setFieldValue('receiver_street', address.street)
                              setFieldValue('receiver_city', address.city)
                              setFieldValue('receiver_country_a2', address.country_a2)
                              setFieldValue('receiver_spcode', address.spcode)
                              setFieldValue('receiver_postcode', address.postcode)
                              setFieldValue('receiver_is_residential', address.is_residential)
                              setFieldValue('receiver_phone_no', address.phone)
                              setFieldValue('receiver_phone_country_code', address.phone_country)
                              setFieldValue('receiver_email', address.email)
                            }}
                          >Fill Receiver</Button>
                        </List.Item>
                      }}
                    />
                  </Col>
                </Row>
              </Panel>
            </Collapse>
            <div className="row">
              <div className="row">
                <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                  <label className="form-label-light">Shipme Account Number</label>
                  <Field
                    name="shipme_acct_no"
                    type="text"
                    className={
                      "form-control" +
                      (errors.shipme_acct_no && touched.shipme_acct_no
                        ? " is-invalid"
                        : "")
                    }
                    onBlur={() => {
                      refreshAddressList(values.shipme_acct_no)
                    }}
                  />
                  <ErrorMessage
                    name="shipme_acct_no"
                    component="div"
                    className="invalid-feedback"
                  />
                </div>
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-1">
                <div className="card">
                  <div className="card-body">
                    <h4 className="card-title mb-1">Shipper Information</h4>
                    <div className="row" key="address-from">
                      <div className="row" key="address-from-country">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Collection Country (寄件國家)</label>
                          <Field
                            name="shipper_country_a2"
                            as="select"
                            className={
                              "form-control" +
                              (errors.shipper_country_a2 && touched.shipper_country_a2
                                ? " is-invalid"
                                : "")
                            }
                            onBlur={() => {
                              if (values.shipper_country_a2 != fromCountryCode) {
                                setFromCountryCode(values.shipper_country_a2)
                              }
                            }}
                          >
                            <option value="">-- SELECT --</option>
                            {Object.entries(countries.countries).map(([alpha2, country], i) => {
                              return <option value={alpha2} key={`from-country-${i}`}>{alpha2 + " - " + country.name}</option>
                            })}
                          </Field>
                          <ErrorMessage
                            name="shipper_country_a2"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-postalcode">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Postal Code (郵區)</label>
                          <Field
                            name="shipper_postcode"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_postcode && touched.shipper_postcode
                                ? " is-invalid"
                                : "")
                            }
                            placeholder="input 'N/A' if not applicable"
                          />
                          <ErrorMessage
                            name="shipper_postcode"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-spcode">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">State/Province Code (州/省代碼)</label>
                          <Field
                            name="shipper_spcode"
                            type="text"
                            list="shipper-spcode"
                            placeholder="e.g. AL, CA, NY, etc."
                            className={
                              "form-control" +
                              (errors.shipper_spcode && touched.shipper_spcode
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <datalist id="shipper-spcode">
                            {spCodeMap[fromCountryCode] && Object.entries(spCodeMap[fromCountryCode]).map(([code, name]) => {
                              return (
                                <option
                                  value={`${code}`}
                                  key={`${code}`}
                                >
                                  {`${name}`}
                                </option>
                              );
                            })}
                          </datalist>
                          <ErrorMessage
                            name="shipper_spcode"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-city">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">City (城市)</label>
                          <Field
                            name="shipper_city"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_city && touched.shipper_city
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_city"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-line1">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Address - Line 1 (寄件提貨地址)</label>
                          <Field
                            name="shipper_addr"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_addr && touched.shipper_addr
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_addr"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-line2">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Address - Line 2 (寄件提貨地址 2)</label>
                          <Field
                            name="shipper_addr_2"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_addr_2 && touched.shipper_addr_2
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_addr_2"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-street">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Collection Street (寄件提貨街道)</label>
                          <Field
                            name="shipper_street"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_street && touched.shipper_street
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_street"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-is-residential">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <Checkbox
                            onChange={(e) => {
                              setFieldValue("shipper_is_residential", e.target.checked)
                            }}
                            checked={values.shipper_is_residential}
                          /> &nbsp;

                          <label className="form-label-light">Residential Address (住宅地址)</label>
                        </div>
                      </div>

                      <div className="row" key="address-from-companyname">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Collection Company Name (寄件人公司名稱)</label>
                          <Field
                            name="shipper_company_name"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_company_name && touched.shipper_company_name
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_company_name"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-contact">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Contact Name (寄件人名稱)</label>
                          <Field
                            name="shipper_name"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_name && touched.shipper_name
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_name"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-phone">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Phone No. (寄件人聯絡電話號)</label>
                          <div className="row">
                            <div className="col-xxl-3 col-xl-3 col-lg-3">
                              <Field
                                name="shipper_phone_country_code"
                                as="select"
                                className={
                                  "form-control" +
                                  (errors.shipper_phone_country_code && touched.shipper_phone_country_code
                                    ? " is-invalid"
                                    : "")
                                }
                              >
                                <option value="">-- Select --</option>
                                {countryCallingCodeList.map(code => {
                                  return <option value={code}>+{code}</option>
                                })}
                              </Field>
                            </div>
                            <div className="col-xxl-9 col-xl-9 col-lg-9">
                              <Field
                                name="shipper_phone_no"
                                type="text"
                                className={
                                  "form-control" +
                                  (errors.shipper_phone_no && touched.shipper_phone_no
                                    ? " is-invalid"
                                    : "")
                                }
                              />
                              <ErrorMessage
                                name="shipper_phone_no"
                                component="div"
                                className="invalid-feedback"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="row" key="address-from-email">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Email Address (電子郵件地址, 如沒有可不填)</label>
                          <Field
                            name="shipper_email"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_email && touched.shipper_email
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_email"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-ref">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Shipper's Pick Up Reference No. (寄件提貨參考編號，如有)</label>
                          <Field
                            name="shipper_ref_no"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_ref_no && touched.shipper_ref_no
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="shipper_ref_no"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-1">
                <div className="card">
                  <div className="card-body">
                    <h4 className="card-title mb-1">Receiver Information</h4>
                    <div className="row" key="address-to">
                      <div className="row" key="address-to-country">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Destination Country (收件國家)</label>
                          <Field
                            name="receiver_country_a2"
                            as="select"
                            className={
                              "form-control" +
                              (errors.receiver_country_a2 && touched.receiver_country_a2
                                ? " is-invalid"
                                : "")
                            }
                            onBlur={() => {
                              if (values.receiver_country_a2 != toCountryCode) {
                                setToCountryCode(values.receiver_country_a2)
                              }
                            }}
                          >
                            <option value="">-- SELECT --</option>
                            {Object.entries(countries.countries).map(([alpha2, country], i) => {
                              return <option value={alpha2} key={`from-country-${i}`}>{alpha2 + " - " + country.name}</option>
                            })}
                          </Field>
                          <ErrorMessage
                            name="shipper_country_a2"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-postalcode">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Postal Code (郵區)</label>
                          <Field
                            name="receiver_postcode"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_postcode && touched.receiver_postcode
                                ? " is-invalid"
                                : "")
                            }
                            placeholder="input 'N/A' if not applicable"
                          />
                          <ErrorMessage
                            name="receiver_postcode"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-spcode">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">State/Province Code (州/省代碼)</label>
                          <Field
                            name="receiver_spcode"
                            type="text"
                            list="receiver-spcode"
                            placeholder="e.g. AL, CA, NY, etc."
                            className={
                              "form-control" +
                              (errors.receiver_spcode && touched.receiver_spcode
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <datalist id="receiver-spcode">
                            {spCodeMap[toCountryCode] && Object.entries(spCodeMap[toCountryCode]).map(([code, name]) => {
                              return (
                                <option
                                  value={`${code}`}
                                  key={`${code}`}
                                >
                                  {`${name}`}
                                </option>
                              );
                            })}
                          </datalist>
                          <ErrorMessage
                            name="receiver_spcode"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-city">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">City (城市)</label>
                          <Field
                            name="receiver_city"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_city && touched.receiver_city
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="receiver_city"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-address-1">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Address - Line 1 (收件派貨地址)</label>
                          <Field
                            name="receiver_addr"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_addr && touched.receiver_addr
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="receiver_addr"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-address-2">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Address - Line 2 (收件派貨地址 2)</label>
                          <Field
                            name="receiver_addr_2"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_addr_2 && touched.receiver_addr_2
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="receiver_addr_2"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-street">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Delivery Street (收件派貨街道)</label>
                          <Field
                            name="receiver_street"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_street && touched.receiver_street
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="receiver_street"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-is-residential">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <Checkbox
                            onChange={(e) => {
                              setFieldValue("receiver_is_residential", e.target.checked)
                            }}
                          /> &nbsp;

                          <label className="form-label-light">Residential Address (住宅地址)</label>
                        </div>
                      </div>

                      <div className="row" key="address-to-company">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Receiver Company Name (收件人公司名稱)</label>
                          <Field
                            name="receiver_company_name"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_company_name && touched.receiver_company_name
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="receiver_company_name"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-contact">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Contact Name (收件人名稱)</label>
                          <Field
                            name="receiver_name"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_name && touched.receiver_name
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="receiver_name"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-phone">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Phone No. (收件人聯絡電話號)</label>
                          <div className="row">
                            <div className="col-xxl-3 col-xl-3 col-lg-3">
                              <Field
                                name="receiver_phone_country_code"
                                as="select"
                                className={
                                  "form-control" +
                                  (errors.receiver_phone_country_code && touched.receiver_phone_country_code
                                    ? " is-invalid"
                                    : "")
                                }
                              >
                                <option value="">-- Select --</option>
                                {countryCallingCodeList.map(code => {
                                  return <option value={code}>+{code}</option>
                                })}
                              </Field>
                            </div>
                            <div className="col-xxl-9 col-xl-9 col-lg-9">
                              <Field
                                name="receiver_phone_no"
                                type="text"
                                className={
                                  "form-control" +
                                  (errors.receiver_phone_no && touched.receiver_phone_no
                                    ? " is-invalid"
                                    : "")
                                }
                              />
                              <ErrorMessage
                                name="receiver_phone_no"
                                component="div"
                                className="invalid-feedback"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="row" key="address-to-email">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <label className="form-label-light">Email Address (電子郵件地址, 如沒有可不填)</label>
                          <Field
                            name="receiver_email"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_email && touched.receiver_email
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="receiver_email"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <h4 className="card-title mb-1">Packages ({isMetric() ? "KG" : "Pounds"} / {isMetric() ? "CM" : "IN"})</h4>
                <FieldArray
                  name="packages"
                  render={(arrayHelpers) => (
                    <div>
                      {(
                        values.packages.map((p, index) => (
                          <>
                            <div className="row" key={`package-${index}`}>
                              <div className="col-xxl-12 col-xl-12 col-lg-12">
                                <a
                                  className="c-pointer"
                                  onClick={() => arrayHelpers.remove(index)} // remove a friend from the list
                                >
                                  X
                                </a>
                                <strong> Package {index + 1} </strong>
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                <label className="form-label-light">Weight</label>
                                <Field
                                  name={`packages[${index}].weight`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.weight}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                <label className="form-label-light">Length</label>
                                <Field
                                  name={`packages[${index}].length`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.length}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                <label className="form-label-light">Width</label>
                                <Field
                                  name={`packages[${index}].width`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.width}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                <label className="form-label-light">Height</label>
                                <Field
                                  name={`packages[${index}].height`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.height}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                <label className="form-label-light">Quantity</label>
                                <Field
                                  name={`packages[${index}].quantity`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.quantity}
                                />
                              </div>
                            </div>
                          </>
                        ))
                      )}
                      <span>
                        <a
                          className="btn btn-primary mr-2"
                          onClick={() => arrayHelpers.insert(values.packages.length, { quantity: 1 })} // insert an empty string at a position
                        >
                          ADD
                        </a>
                      </span>
                    </div>
                  )}
                />
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <h4 className="card-title mb-1">Commercial Invoice</h4>

                <div className="row mb-1">
                  <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                    <Radio.Group onChange={(e) => {
                      setIsInvoiceNeeded(e.target.value == "2")
                      setFieldValue("invoice.is_needed", e.target.value == "2")

                      setIsInvoiceSelfUpload(e.target.value == "3")
                      setFieldValue("invoice.is_self_upload", e.target.value == "3")
                    }} defaultValue="1">
                      <Radio.Button value="1">No Need</Radio.Button>
                      <Radio.Button value="2">Use UPS Official</Radio.Button>
                      <Radio.Button value="3">Upload One</Radio.Button>
                    </Radio.Group>
                  </div>
                </div>

                {
                  isInvoiceNeeded ? <>
                    <div className="row">
                      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                        <label className="form-label-light">Invoice Number</label>
                        <Field
                          name="invoice.invoice_number"
                          type="text"
                          className={"form-control"}
                        />
                      </div>

                      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                        <label className="form-label-light">Reason For Export</label>
                        <Field
                          name="invoice.export_reason"
                          as="select"
                          className={"form-control"}
                        >
                          <option value="SALE">SALE</option>
                          <option value="GIFT">GIFT</option>
                          <option value="SAMPLE">SAMPLE</option>
                          <option value="RETURN">RETURN</option>
                          <option value="REPAIR">REPAIR</option>
                          <option value="INTERCOMPANYDATA">INTER COMPANY DATA</option>
                          <option value="OTHER">OTHER</option>
                        </Field>
                      </div>

                      <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                        <label className="form-label-light">Currency Code</label>
                        <Field
                          name="invoice.ccy"
                          as="select"
                          className={"form-control"}
                        >
                          {currencyList.map(code => {
                            return (<>
                              <option value={code}>{code}</option>
                            </>)
                          })}
                        </Field>
                      </div>
                    </div>

                    <FieldArray
                      name="invoice.products"
                      render={(arrayHelpers) => (
                        <div>
                          {(
                            values.invoice.products.map((p, index) => (
                              <>
                                <div className="row" key={`product-${index}`}>
                                  <div className="col-xxl-12 col-xl-12 col-lg-12">
                                    <a
                                      className="c-pointer"
                                      onClick={() => arrayHelpers.remove(index)} // remove a friend from the list
                                    >
                                      X
                                    </a>
                                    <strong> Product {index + 1} </strong>
                                  </div>

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                    <label className="form-label-light">Unit</label>
                                    <Field
                                      name={`invoice.products[${index}].no_of_unit`}
                                      type="number"
                                      className={"form-control"}
                                      value={p.no_of_unit}
                                    />
                                  </div>

                                  <div className="col-xxl-1 col-xl-1 col-lg-1 mb-1">
                                    <label className="form-label-light">U/M</label>
                                    <Field
                                      name={`invoice.products[${index}].unit_measurement`}
                                      type="text"
                                      className={"form-control"}
                                      value={p.unit_measurement}
                                    />
                                  </div>

                                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                                    <label className="form-label-light">Description of Goods/Part No.</label>
                                    <Field
                                      name={`invoice.products[${index}].desc`}
                                      type="text"
                                      className={"form-control"}
                                      value={p.desc}
                                    />
                                  </div>

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                    <label className="form-label-light">HS Code</label>
                                    <Field
                                      name={`invoice.products[${index}].hs_code`}
                                      type="text"
                                      className={"form-control"}
                                      value={p.hs_code}
                                    />
                                  </div>

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                    <label className="form-label-light">C/T/O</label>
                                    <Field
                                      name={`invoice.products[${index}].origin_country_a2`}
                                      as="select"
                                      className={"form-control"}
                                      value={p.origin_country_a2}
                                    >
                                      <option value="">-- SELECT --</option>
                                      {Object.entries(countries.countries).map(([alpha2, country], i) => {
                                        return <option value={alpha2} key={`origin-country-${i}`}>{alpha2 + " - " + country.name}</option>
                                      })}
                                    </Field>
                                  </div>

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                                    <label className="form-label-light">Unit Value</label>
                                    <Field
                                      name={`invoice.products[${index}].unit_value`}
                                      type="number"
                                      className={"form-control"}
                                      value={p.unit_value}
                                    />
                                  </div>
                                </div>
                              </>
                            ))
                          )}
                          <span>
                            <a
                              className="btn btn-primary mr-2"
                              onClick={() => {
                                let add = {}
                                if (values.invoice.products.length > 0) {
                                  let lastProduct = values.invoice.products[values.invoice.products.length - 1]
                                  add.no_of_unit = 1
                                  add.origin_country_a2 = lastProduct?.origin_country_a2
                                  add.unit_measurement = lastProduct?.unit_measurement
                                }
                                arrayHelpers.insert(values.invoice.products.length, add) // insert an empty string at a position
                              }}
                            >
                              ADD
                            </a>
                          </span>
                        </div>
                      )}
                    />
                  </> : isInvoiceSelfUpload ? <>
                    <div className="row">
                      <div className="col-xxl-12 col-xl-12 col-lg-12 mb-12">
                        <Dragger
                          accept='.pdf'
                          maxCount={1}
                          onChange={(info) => {
                            const { status } = info.file;
                            if (status === 'error') {
                              message.error(`${info.file.name} file upload failed.`);
                            }
                          }}
                          beforeUpload={(file) => {
                            // only allow max 10mb file
                            const isFileSizeAllowed = file.size / 1024 / 1024 < 10;
                            if (!isFileSizeAllowed) {
                              message.error('File must smaller than 10MB');
                              return Upload.LIST_IGNORE;
                            }

                            setSelfUploadInvoice(file)
                          }}
                        >
                          <p className="ant-upload-drag-icon">
                            <InboxOutlined />
                          </p>
                          <p className="ant-upload-text">Click or drag file to this area to upload</p>
                          <p className="ant-upload-hint">
                            Upload your commercial invoice PDF here
                          </p>
                        </Dragger>
                      </div>
                    </div>
                  </> : null
                }
              </div>
            </div>

            {
              isPickupAvailable ? <>
                <div className="card">
                  <div className="card-body">
                    <h4 className="card-title mb-1">Pickup</h4>

                    <div className="row mb-1">
                      <Checkbox
                        onChange={(e) => {
                          setIsPickupNeeded(e.target.checked)
                          setFieldValue("pickup.is_needed", e.target.checked)
                        }}
                        checked={isPickupNeeded}
                      >
                        Schedule Pickup
                      </Checkbox>
                    </div>

                    {
                      isPickupNeeded && pickupDate && pickupReadyTime && pickupCloseTime ? <>
                        <div className="row">
                          <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                            I am sending my shipment on <strong>{pickupDate.format("DD MMM")} (Today)</strong> ready from &nbsp;

                            <TimePicker
                              onChange={(time) => {
                                let newReadyTime = moment(time.toDate())
                                setPickupReadyTime(newReadyTime)

                                let newCloseTime = newReadyTime.clone().add(6, 'hour')
                                if (newCloseTime.isAfter(pickupCloseTime)) setPickupCloseTime(newCloseTime)
                              }}
                              minuteStep={15}
                              format="HH:mm"
                              value={dayjs(pickupReadyTime.format("HH:mm"), 'HH:mm')}
                              placeholder="Ready Time"
                              disabledTime={() => {
                                return {
                                  disabledHours: () => Array.from({ length: allowedTime.hour() }, (_, i) => i),
                                }
                              }}
                            /> &nbsp; till &nbsp;

                            <TimePicker
                              onChange={(time) => {
                                let newCloseTime = moment(time.toDate())
                                let newReadyTime = newCloseTime.clone().subtract(6, 'hour')
                                if (newReadyTime.isBefore(allowedTime)) {
                                  newReadyTime = allowedTime.clone()
                                  newCloseTime = newReadyTime.clone().add(6, 'hour')
                                }
                                if (newReadyTime.isBefore(pickupReadyTime)) setPickupReadyTime(newReadyTime)
                                setPickupCloseTime(newCloseTime)
                              }}
                              minuteStep={15}
                              format="HH:mm"
                              value={dayjs(pickupCloseTime.format("HH:mm"), 'HH:mm')}
                              placeholder="Close Time"
                            />
                          </div>

                          <div className="col-xxl-4 col-xl-4 col-lg-4 mb-1">
                            <div className="mb-1">
                              <label className="form-label-light">Where should the courier pick up the shipment?</label>
                              <Field
                                name={`pickup.pickup_point`}
                                as="select"
                                className={"form-control"}
                              >
                                <option value="">-- SELECT --</option>
                                <option value="reception">Reception</option>
                                <option value="lobby">Lobby</option>
                              </Field>
                            </div>

                            <div className="mb-1">
                              <label className="form-label-light">Instructions for the courier</label>
                              <Field
                                name={`pickup.instructions`}
                                as='textarea'
                                className={"form-control"}
                              />
                            </div>
                          </div>

                          <div className="col-xxl-2 col-xl-2 col-lg-2 mb-1">
                          </div>

                          <div className="col-xxl-6 col-xl-6 col-lg-6 mb-1">

                            <div className="row mb-1">
                              <label className="form-label">Total Pickup Weight (KG)</label>
                              <a>{getTotalWeightFromPkg(values.packages)} KG</a>
                            </div>

                            <div className="row">
                              <label className="form-label">Pickup Address</label>

                              {values.shipper_is_residential ? <a>(Residential Address)</a> : <></>}
                              <a>{values.shipper_name}</a>
                              <a>{values.shipper_company_name}</a>
                              <a>{values.shipper_addr}</a>
                              <a>{values.shipper_addr_2}</a>
                              <a>{values.shipper_street}</a>
                              <a>{values.shipper_city}</a>
                              <a>{values.shipper_country_a2}</a>
                              <a>{values.shipper_email}</a>
                              <a>{values.shipper_phone_no}</a>
                            </div>
                          </div>
                        </div>
                      </> : <></>
                    }
                  </div>
                </div>
              </> : null
            }

            <div className="card">
              <div className="card-body">
                <h4 className="card-title mb-1">Services</h4>
                <div className="row" key="vendor_service">
                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                    <label className="form-label-light">Service</label>
                    <Field
                      name="vendor_service"
                      as="select"
                      className={
                        "form-control" +
                        (errors.vendor_service && touched.vendor_service
                          ? " is-invalid"
                          : "")
                      }
                    >
                      {
                        allowedVendorService.map(([key, value]) => {
                          return <option value={key}>{value}</option>
                        })
                      }
                    </Field>
                    <ErrorMessage
                      name="vendor_service"
                      component="div"
                      className="invalid-feedback"
                    />
                  </div>

                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                    <label className="form-label-light">Signature</label>
                    <Field
                      name="signature_type"
                      as="select"
                      className={
                        "form-control" +
                        (errors.signature_type && touched.signature_type
                          ? " is-invalid"
                          : "")
                      }
                    >
                      <option value="">Not Required</option>
                      <option value="1">Signature Required</option>
                      <option value="2">Adult Signature Required</option>
                    </Field>
                    <ErrorMessage
                      name="signature_type"
                      component="div"
                      className="invalid-feedback"
                    />
                  </div>

                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                    <label className="form-label-light">Duty & Tax (Pay By)</label>
                    <Field
                      name="tnd_pay_by"
                      as="select"
                      className={
                        "form-control" +
                        (errors.tnd_pay_by && touched.tnd_pay_by
                          ? " is-invalid"
                          : "")
                      }
                    >
                      <option value="shipper">Shipper</option>
                      <option value="consignee">Consignee</option>
                    </Field>
                    <ErrorMessage
                      name="tnd_pay_by"
                      component="div"
                      className="invalid-feedback"
                    />
                  </div>

                  {
                    values.tnd_pay_by === 'consignee' ?
                      <>
                        <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                          <label className="form-label-light">Tax & Duty UPS Account (Pay By)</label>
                          <Field
                            name="tnd_pay_by_acct"
                            type="text"
                            className={
                              "form-control" +
                              (errors.tnd_pay_by_acct && touched.tnd_pay_by_acct
                                ? " is-invalid"
                                : "")
                            }
                          />
                          <ErrorMessage
                            name="tnd_pay_by_acct"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </> :
                      <></>
                  }

                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                    <label className="form-label-light">IOSS Number (如有)</label>
                    <Field
                      name="ioss_no"
                      type="text"
                      className={
                        "form-control" +
                        (errors.ioss_no && touched.ioss_no
                          ? " is-invalid"
                          : "")
                      }
                    />
                    <ErrorMessage
                      name="ioss_no"
                      component="div"
                      className="invalid-feedback"
                    />
                  </div>

                  <div className="col-xxl-9 col-xl-9 col-lg-9 mb-1">
                    <label className="form-label-light">Specific Goods Description (商品名稱/說明)</label>
                    <Field
                      name="spec_good_desc"
                      type="text"
                      className={
                        "form-control" +
                        (errors.spec_good_desc && touched.spec_good_desc
                          ? " is-invalid"
                          : "")
                      }
                    />
                    <ErrorMessage
                      name="spec_good_desc"
                      component="div"
                      className="invalid-feedback"
                    />
                  </div>
                </div>

                <div className="mt-3">
                  {isLoading ? <Loader /> :
                    <a
                      className="btn btn-primary mr-2"
                      disabled={isLoading}
                      onClick={async () => {
                        setIsLoading(true);
                        setQuotation(null);

                        try {
                          const validations = await validateForm();
                          if (validations && Object.keys(validations).length > 0) {
                            setErrors(validations);
                            let newTouched = { ...touched }
                            Object.keys(validations).forEach((k) => { newTouched[k] = true })
                            setTouched(newTouched)
                            message.error("Please check the form again");
                          } else if (await validatePackages(formikRef.current.values)) {
                            const resp = await shipmentOrderService.quote(formikRef.current.values, 'user');
                            setQuotation(resp)
                          }
                        } catch (e) {
                          console.log(e)
                        }

                        setIsLoading(false)
                      }}
                    >
                      Quote
                    </a>
                  }
                </div>
              </div>
            </div>

            {
              quotation ? <div className="card">
                <div className="card-body card-body-dark">
                  <h4 className="card-title mb-1">Quotation</h4>

                  <div className="row">
                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                      <label className="form-label">Sending shipment on</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <strong>{moment(new Date()).format('DD MMM YYYY')}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                      <label className="form-label">Total Chargeable Weight</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <strong>{quotation.billableWeight} {quotation.billableWeightUnit}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                      <label className="form-label">Delivery Service</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <strong>{vendorServiceMap[formikRef.current.values["vendor_service"]]}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-1">
                      <label className="form-label">Estimated Price</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          <strong>{quotation.priceAmt} {quotation.priceCcy}</strong> (Total)
                        </div>

                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-1">
                          {quotation.breakdown?.base} (Base)<br />
                          {quotation.breakdown?.fuelCharge} (Fuel Surcharge)<br />
                          {quotation.breakdown?.demandSurcharge} (Demand Surcharge)<br />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3">
                    {isLoading ? <Loader /> :
                      <button
                        type="submit"
                        className="btn btn-success mr-2"
                        disabled={isLoading}
                      >
                        Create
                      </button>
                    }
                  </div>
                </div>
              </div> : null
            }
          </Form>
        )}
      </Formik >
    </>
  );
}
export default ShipmentOrderCreateForm;
