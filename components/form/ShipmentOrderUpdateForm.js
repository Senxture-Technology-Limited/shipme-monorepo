import moment from "moment";
import { ErrorMessage, Field, FieldArray, Form, Formik, } from "formik";
import Loader from "../elements/Loader";
import * as Yup from "yup";
import { useRef, useState } from "react";
import countries from "countries-list";

import { addressService } from "../../services/address.service";
import { shipmentOrderService } from "../../services/shipment.order.service";
import { Checkbox } from 'antd';

const initialValues = {
  shipme_acct_no: "",

  shipper_country_a2: "",
  shipper_postcode: "",
  shipper_spcode: "",
  shipper_city: "",
  shipper_street: "",
  shipper_addr: "",
  shipper_name: "",
  shipper_company_name: "",
  shipper_phone_no: "",
  shipper_email: "",
  shipper_ref_no: "",

  receiver_country_a2: "",
  receiver_postcode: "",
  receiver_spcode: "",
  receiver_city: "",
  receiver_street: "",
  receiver_addr: "",
  receiver_name: "",
  receiver_company_name: "",
  receiver_phone_no: "",
  receiver_email: "",

  packages: [{ quantity: 1 }],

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
  signature_type: "",
};

const validationSchema = Yup.object().shape({
  shipme_acct_no: Yup.string().required("Shipme account number is required"),

  shipper_country_a2: Yup.string().required("Shipper country is required"),
  shipper_street: Yup.string().max(35, 'Street only allows 35 characters').required("Shipper street is required"),
  shipper_addr: Yup.string().max(35, 'Address Line 1 only allows 35 characters').required("Shipper address is required"),
  shipper_addr_2: Yup.string().max(35, 'Address Line 2 only allows 35 characters').nullable(),
  shipper_company_name: Yup.string().required("Shipper company name is required"),
  shipper_name: Yup.string().required("Shipper name is required"),
  shipper_email: Yup.string().email("Shipper email is invalid"),
  shipper_phone_no: Yup.string().matches(/^[0-9]{10,}?$/, 'Phone number is not valid').required("Shipper phone number is required"),

  receiver_country_a2: Yup.string().required("Receiver country is required"),
  receiver_street: Yup.string().max(35, 'Street only allows 35 characters').required("Receiver street is required"),
  receiver_addr: Yup.string().max(35, 'Address Line 1 only allows 35 characters').required("Receiver address is required"),
  receiver_addr_2: Yup.string().max(35, 'Address Line 2 only allows 35 characters').nullable(),
  receiver_company_name: Yup.string().required("Receiver company name is required"),
  receiver_name: Yup.string().required("Receiver name is required"),
  receiver_email: Yup.string().email("Receiver email is invalid"),
  receiver_phone_no: Yup.string().matches(/^[0-9]{10,}?$/, 'Phone number is not valid').required("Receiver phone number is required"),

  vendor_service: Yup.string().required("Service is required"),
  spec_good_desc: Yup.string().required("Specific good description is required"),
});

const serviceDisplayMap = {
  "ups;65": "UPS - Saver",
  "ups;08": "UPS - Expedited",
  "ups;07": "UPS - Express",
  "ups;96": "UPS - Worldwide Express Freight",
  // "dhl;P": "DHL - Express Worldwide nondoc",
}

function ShipmentOrderUpdateForm({ order, onSubmit, lang = 'en' }) {
  const formikRef = useRef(null);
  const [isLoading, setIsLoading] = useState(false)

  const spCodeMap = addressService.getSpCodeMap()
  let [fromCountryCode, setFromCountryCode] = useState("");
  let [toCountryCode, setToCountryCode] = useState("");
  let [quotation, setQuotation] = useState(null);
  let [isInvoiceNeeded, setIsInvoiceNeeded] = useState(order.invoice?.is_needed);

  const validatePackages = async (values) => {
    if (values.packages.length <= 0) {
      alert("Minimum: 1 package")
      return false;
    }

    for (let i = 0; i < values.packages.length; i++) {
      let pkg = values.packages[i]
      if (!pkg.weight || pkg.weight <= 0) {
        alert("Weight must be positive")
        return false;
      }
      if (!pkg.length || pkg.length <= 0) {
        alert("Length must be positive")
        return false;
      }
      if (!pkg.width || pkg.width <= 0) {
        alert("Width must be positive")
        return false;
      }
      if (!pkg.height || pkg.height <= 0) {
        alert("Height must be positive")
        return false;
      }
      if (!pkg.quantity || pkg.quantity <= 0) {
        alert("Quantity must be positive")
        return false;
      }
    };

    return true;
  }

  const isFromHk = () => {
    return !["MM", "US", "LR"].includes(fromCountryCode.toUpperCase())
  }
  const initValues = { 
    ...order,
    vendor_service: order.vendor + ";" + order.service,
  }

  return (
    <>
      <Formik
        innerRef={formikRef}
        initialValues={initValues}
        validationSchema={validationSchema}
        onSubmit={async (fields) => {
          let v = { ...fields }

          let isPackageValid = await validatePackages(v)
          if (!isPackageValid) return

          v.quotationPriceAmt = quotation?.priceAmt

          setIsLoading(true);
          shipmentOrderService.update(order.id, v, 'user').then((resp) => {
            setIsLoading(false)
            onSubmit(resp)
          })
        }}
      >
        {({ errors, status, touched, values, validateForm, setFieldValue, setErrors, setTouched }) => (
          <Form>
            <div className="row">
              <div className="row">
                <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                  />
                  <ErrorMessage
                    name="shipme_acct_no"
                    component="div"
                    className="invalid-feedback"
                  />
                </div>
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <div className="card">
                  <div className="card-body">
                    <h4 className="card-title mb-3">Shipper Information</h4>
                    <div className="row" key="address-from">
                      <div className="row" key="address-from-country">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                          />
                          <ErrorMessage
                            name="shipper_postcode"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-spcode">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          <label className="form-label-light">Address - Line 2 (寄件提貨地址 2，可不填)</label>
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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

                      <div className="row" key="address-from-companyname">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          <label className="form-label-light">Phone No. (寄件人聯絡電話號)</label>
                          <Field
                            name="shipper_phone_no"
                            type="text"
                            className={
                              "form-control" +
                              (errors.shipper_phone_no && touched.shipper_phone_no
                                ? " is-invalid"
                                : "")
                            }
                            placeholder="e.g. 85298765432 // include area code"
                          />
                          <ErrorMessage
                            name="shipper_phone_no"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-from-email">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <div className="card">
                  <div className="card-body">
                    <h4 className="card-title mb-3">Receiver Information</h4>
                    <div className="row" key="address-to">
                      <div className="row" key="address-to-country">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                          />
                          <ErrorMessage
                            name="receiver_postcode"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-spcode">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          <label className="form-label-light">Address - Line 2 (收件派貨地址 2，可不填)</label>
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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

                      <div className="row" key="address-to-company">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          <label className="form-label-light">Phone No. (收件人聯絡電話號)</label>
                          <Field
                            name="receiver_phone_no"
                            type="text"
                            className={
                              "form-control" +
                              (errors.receiver_phone_no && touched.receiver_phone_no
                                ? " is-invalid"
                                : "")
                            }
                            placeholder="e.g. 85298765432 // include area code"
                          />
                          <ErrorMessage
                            name="receiver_phone_no"
                            component="div"
                            className="invalid-feedback"
                          />
                        </div>
                      </div>

                      <div className="row" key="address-to-email">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                <h4 className="card-title mb-3">Packages ({isFromHk() ? "KG" : "Pounds"} / {isFromHk() ? "CM" : "IN"})</h4>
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

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                                <label className="form-label-light">Weight</label>
                                <Field
                                  name={`packages[${index}].weight`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.weight}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                                <label className="form-label-light">Length</label>
                                <Field
                                  name={`packages[${index}].length`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.length}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                                <label className="form-label-light">Width</label>
                                <Field
                                  name={`packages[${index}].width`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.width}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                                <label className="form-label-light">Height</label>
                                <Field
                                  name={`packages[${index}].height`}
                                  type="number"
                                  className={"form-control"}
                                  value={p.height}
                                />
                              </div>

                              <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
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
                <h4 className="card-title mb-3">Commercial Invoice</h4>

                <div className="row">
                  <Checkbox
                    onChange={(e) => {
                      setIsInvoiceNeeded(e.target.checked)
                      setFieldValue("invoice.is_needed", e.target.checked)
                    }}
                    checked={order.invoice?.is_needed}
                  >
                    I need Commercial Invoice
                  </Checkbox>
                </div>

                {
                  isInvoiceNeeded ? <>
                    <div className="row my-4">
                      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                        <label className="form-label-light">Invoice Number</label>
                        <Field
                          name="invoice.invoice_number"
                          type="text"
                          className={"form-control"}
                        />
                      </div>

                      <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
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

                      <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                        <label className="form-label-light">Currency Code</label>
                        <Field
                          name="invoice.ccy"
                          type="text"
                          className={"form-control"}
                        />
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

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                                    <label className="form-label-light">Unit</label>
                                    <Field
                                      name={`invoice.products[${index}].no_of_unit`}
                                      type="number"
                                      className={"form-control"}
                                      value={p.no_of_unit}
                                    />
                                  </div>

                                  <div className="col-xxl-1 col-xl-1 col-lg-1 mb-3">
                                    <label className="form-label-light">U/M</label>
                                    <Field
                                      name={`invoice.products[${index}].unit_measurement`}
                                      type="text"
                                      className={"form-control"}
                                      value={p.unit_measurement}
                                    />
                                  </div>

                                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                    <label className="form-label-light">Description of Goods/Part No.</label>
                                    <Field
                                      name={`invoice.products[${index}].desc`}
                                      type="text"
                                      className={"form-control"}
                                      value={p.desc}
                                    />
                                  </div>

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                                    <label className="form-label-light">HS Code</label>
                                    <Field
                                      name={`invoice.products[${index}].hs_code`}
                                      type="text"
                                      className={"form-control"}
                                      value={p.hs_code}
                                    />
                                  </div>

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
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

                                  <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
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
                  </> : null
                }
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <h4 className="card-title mb-3">Services</h4>
                <div className="row" key="vendor_service">
                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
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
                        Object.entries(serviceDisplayMap).map(([key, value]) => {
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

                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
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

                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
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

                  <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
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

                  <div className="col-xxl-9 col-xl-9 col-lg-9 mb-3">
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

                {/* <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                  <label className="form-label-light">Available Pick Up Date & Time (提貨日期和時間)</label>
                  <Field
                    name="available_pick_up_at"
                    type="text"
                    className={
                      "form-control" +
                      (errors.available_pick_up_at && touched.available_pick_up_at
                        ? " is-invalid"
                        : "")
                    }
                  />
                  <ErrorMessage
                    name="available_pick_up_at"
                    component="div"
                    className="invalid-feedback"
                  />
                </div> */}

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
                            console.log(validations)
                            setErrors(validations);
                            let newTouched = { ...touched }
                            Object.keys(validations).forEach((k) => { newTouched[k] = true })
                            setTouched(newTouched)
                            alert("Please check the form again")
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
                  <h4 className="card-title mb-3">Quotation</h4>

                  <div className="row">
                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                      <label className="form-label">Sending shipment on</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          {moment(new Date()).format('DD MMM YYYY')}
                        </div>
                      </div>
                    </div>

                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                      <label className="form-label">Total Chargeable Weight</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          {quotation.billableWeight} {quotation.billableWeightUnit}                        </div>
                      </div>
                    </div>

                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                      <label className="form-label">Delivery Service</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          {serviceDisplayMap[formikRef.current.values["vendor_service"]]}
                        </div>
                      </div>
                    </div>

                    <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                      <label className="form-label">Estimated Price</label>
                      <div className="row">
                        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                          {quotation.priceAmt} {quotation.priceCcy}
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
                        Submit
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
export default ShipmentOrderUpdateForm;
