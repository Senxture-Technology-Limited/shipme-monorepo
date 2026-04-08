import { ErrorMessage, Field, FieldArray, Form, Formik } from "formik";
import Loader from "../elements/Loader";
import * as Yup from "yup";
import { useState } from "react";
import { addressService } from '../../services/address.service';
import { VENDOR_MAP, VENDOR_SERVICE_MAP } from "../constants/vendor";
import countries from "countries-list";

const initialValues = {
  fromPostalCode: "",
  fromCountryCode: "",
  fromSpAndCity: "",
  toPostalCode: "",
  toCountryCode: "",
  toSpAndCity: "",

  signatureType: "",
  declaredValue: 0,
  dutyAndTaxPayer: "consignee",

  packages: [{ quantity: 1 }],
  service: "ups;65",
};

const validationSchema = Yup.object().shape({
  fromPostalCode: Yup.string().required("Postal code is required"),
  fromCountryCode: Yup.string().required("Country is required"),
  toPostalCode: Yup.string().required("Postal code is required"),
  toCountryCode: Yup.string().required("Country is required"),

  service: Yup.string().required("Service is required"),
});

function ShipmentRatingForm({ isLoading, onSubmit, onError }) {
  let [fromCountryCode, setFromCountryCode] = useState("");
  let [fromPostalCode, setFromPostalCode] = useState("");

  let [toCountryCode, setToCountryCode] = useState("");
  let [toPostalCode, setToPostalCode] = useState("");

  let [fromSpAndCityList, setFromSpAndCityList] = useState([]);
  let [toSpAndCityList, setToSpAndCityList] = useState([]);
  let [isFedex, setIsFedex] = useState(false);

  const isMetric = (fromCountryA2) => !["MM", "US", "LR"].includes(fromCountryA2?.toUpperCase());

  const validatePackages = async (values) => {
    if (values.packages.length <= 0) {
      onError("Minimum: 1 package")
      return false;
    }

    for (let i = 0; i < values.packages.length; i++) {
      let pkg = values.packages[i]
      if (!pkg.weight || pkg.weight <= 0) {
        onError("Weight must be positive")
        return false;
      }
      if (!pkg.length || pkg.length <= 0) {
        onError("Length must be positive")
        return false;
      }
      if (!pkg.width || pkg.width <= 0) {
        onError("Width must be positive")
        return false;
      }
      if (!pkg.height || pkg.height <= 0) {
        onError("Height must be positive")
        return false;
      }
      if (!pkg.quantity || pkg.quantity <= 0) {
        onError("Quantity must be positive")
        return false;
      }
    };

    return true;
  }

  const validateFromAddress = async (values, shouldAlert) => {
    if (values.fromCountryCode == "HK") {
      setFromSpAndCityList([])
      return true
    }

    let req = {
      "country_a2": values.fromCountryCode,
      "postal_code": values.fromPostalCode,
    }

    let resp = await addressService.listSpCity(req, "admin");
    let spAndCityList = []
    resp?.map(result => {
      if (!result.sp_code) return;
      spAndCityList.push({
        "value": result.sp_code + ";" + result.city,
        "name": result.sp_code + " | " + result.city,
      })
    });
    setFromSpAndCityList([...new Set(spAndCityList)])

    return true
  }

  const validateToAddress = async (values, shouldAlert) => {
    if (values.toCountryCode == "HK") {
      setToSpAndCityList([])
      return true
    }

    let req = {
      "country_a2": values.toCountryCode,
      "postal_code": values.toPostalCode,
    }

    let resp = await addressService.listSpCity(req, "admin")
    let spAndCityList = []
    resp?.map(result => {
      if (!result.sp_code) return;
      spAndCityList.push({
        "value": result.sp_code + ";" + result.city,
        "name": result.sp_code + " | " + result.city,
      })
    })
    setToSpAndCityList([...new Set(spAndCityList)])

    return true
  }

  return (
    <>
      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={async (fields) => {
          let v = { ...fields }

          let isPackageValid = await validatePackages(v)
          if (!isPackageValid) {
            return
          }

          // TODO (TBC)
          // let isFromAddressValid = await validateFromAddress(v, true)
          // if (!isFromAddressValid) {
          //     return
          // }
          if (fromSpAndCityList.length > 1 && v.fromSpAndCity == "") {
            onError("Please select State/Province & City (From)")
            return
          }

          // TODO (TBC)
          // let isToAddressValid = await validateToAddress(v, true)
          // if (!isToAddressValid) {
          //     return
          // }
          if (toSpAndCityList.length > 1 && v.toSpAndCity == "") {
            onError("Please select State/Province & City (To)")
            return
          }

          let fromSpAndCity = (v.fromSpAndCity ? v.fromSpAndCity : "").split(";")
          v["fromStateProvinceCode"] = fromSpAndCity[0]
          v["fromCity"] = fromSpAndCity.length > 1 ? fromSpAndCity[1] : ""

          let toSpAndCity = (v.toSpAndCity ? v.toSpAndCity : "").split(";")
          v["toStateProvinceCode"] = toSpAndCity[0]
          v["toCity"] = toSpAndCity.length > 1 ? toSpAndCity[1] : ""


          const [vendor, service] = v.service.split(";");
          v['vendor'] = vendor
          v['service'] = service

          onSubmit(v)
        }}
      >
        {({ errors, status, touched, values, setFieldValue }) => (
          <Form>
            <h4 className="card-title mb-3">Address (From)</h4>
            <div className="row" key="address-from">
              <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                <label className="form-label">Country</label>
                <Field
                  name="fromCountryCode"
                  as="select"
                  className={
                    "form-control" +
                    (errors.fromCountryCode && touched.fromCountryCode
                      ? " is-invalid"
                      : "")
                  }
                >
                  <option value="">-- SELECT --</option>
                  {Object.entries(countries.countries).map(([alpha2, country], i) => {
                    return <option value={alpha2} key={`from-country-${i}`}>{alpha2 + " - " + country.name}</option>
                  })}
                </Field>
                <ErrorMessage
                  name="fromCountryCode"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                <label className="form-label">Postal Code</label>
                <Field
                  name="fromPostalCode"
                  type="text"
                  className={
                    "form-control" +
                    (errors.fromPostalCode && touched.fromPostalCode
                      ? " is-invalid"
                      : "")
                  }
                  onBlur={() => {
                    if (values.fromPostalCode != fromPostalCode && values.fromCountryCode) {
                      setFromPostalCode(values.fromPostalCode)
                      validateFromAddress(values, false, false)
                    }
                  }}
                />
                <ErrorMessage
                  name="fromPostalCode"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">State/Province & City</label>
                <Field
                  name="fromSpAndCity"
                  as="select"
                  className={
                    "form-control" +
                    (errors.fromSpAndCity && touched.fromSpAndCity
                      ? " is-invalid"
                      : "")
                  }
                >
                  <option value="">-- SELECT --</option>
                  {
                    fromSpAndCityList.map((spAndCity, i) => {
                      return <option value={spAndCity.value} key={`from-sp-and-city-option-${i}`}>{spAndCity.name}</option>
                    })
                  }
                </Field>
                <ErrorMessage
                  name="fromSpAndCity"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">Residential</label>
                <div className="form-check form-switch">
                  <Field
                    name="fromIsResidential"
                    type="checkbox"
                    className="form-check-input"
                  />
                </div>
                <ErrorMessage
                  name="fromIsResidential"
                  component="div"
                  className="invalid-feedback"
                />
              </div>
            </div>

            <h4 className="card-title mb-3">Address (To)</h4>
            <div className="row" key="address-to">
              <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                <label className="form-label">Country</label>
                <Field
                  name="toCountryCode"
                  as="select"
                  className={
                    "form-control" +
                    (errors.toCountryCode && touched.toCountryCode
                      ? " is-invalid"
                      : "")
                  }
                  onBlur={() => {
                    if (values.toCountryCode != toCountryCode && values.toPostalCode) {
                      setToCountryCode(values.toCountryCode)
                      validateToAddress(values, false, false)
                    }
                  }}
                >
                  <option value="">-- SELECT --</option>
                  {Object.entries(countries.countries).map(([alpha2, country], i) => {
                    return <option value={alpha2} key={`to-country-${i}`}>{alpha2 + " - " + country.name}</option>
                  })}
                </Field>
                <ErrorMessage
                  name="toCountryCode"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                <label className="form-label">Postal Code</label>
                <Field
                  name="toPostalCode"
                  type="text"
                  className={
                    "form-control" +
                    (errors.toPostalCode && touched.toPostalCode
                      ? " is-invalid"
                      : "")
                  }
                  onBlur={() => {
                    if (values.toPostalCode != toPostalCode && values.toCountryCode) {
                      setToPostalCode(values.toPostalCode)
                      validateToAddress(values, false, false)
                    }
                  }}
                />
                <ErrorMessage
                  name="toPostalCode"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">State/Province & City</label>
                <Field
                  name="toSpAndCity"
                  as="select"
                  className={
                    "form-control" +
                    (errors.toSpAndCity && touched.toSpAndCity
                      ? " is-invalid"
                      : "")
                  }
                >
                  <option value="">-- SELECT --</option>
                  {
                    toSpAndCityList.map((spAndCity, i) => {
                      return <option value={spAndCity.value} key={`to-sp-and-city-option-${i}`}>{spAndCity.name}</option>
                    })
                  }
                </Field>
                <ErrorMessage
                  name="toSpAndCity"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">Residential</label>
                <div className="form-check form-switch">
                  <Field
                    name="toIsResidential"
                    type="checkbox"
                    className="form-check-input"
                  />
                </div>
                <ErrorMessage
                  name="toIsResidential"
                  component="div"
                  className="invalid-feedback"
                />
              </div>
            </div>

            <hr className="dropdown-divider my-4" />
            <h4 className="card-title mb-3">Packages (KG / CM)</h4>
            <FieldArray
              name="packages"
              render={(arrayHelpers) => (
                <div>
                  {(
                    values.packages.map((p, index) => (
                      <>
                        <div className="row" key={`package-${index}`}>
                          <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                            <a
                              className="c-pointer"
                              onClick={() => arrayHelpers.remove(index)} // remove a friend from the list
                            >
                              X
                            </a>
                            <strong> Package {index + 1} </strong>
                          </div>

                          <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                            <label className="form-label">Weight</label>
                            <Field
                              name={`packages[${index}].weight`}
                              type="number"
                              className={"form-control"}
                              value={p.weight}
                            />
                          </div>

                          <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                            <label className="form-label">Length</label>
                            <Field
                              name={`packages[${index}].length`}
                              type="number"
                              className={"form-control"}
                              value={p.length}
                            />
                          </div>

                          <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                            <label className="form-label">Width</label>
                            <Field
                              name={`packages[${index}].width`}
                              type="number"
                              className={"form-control"}
                              value={p.width}
                            />
                          </div>

                          <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                            <label className="form-label">Height</label>
                            <Field
                              name={`packages[${index}].height`}
                              type="number"
                              className={"form-control"}
                              value={p.height}
                            />
                          </div>

                          <div className="col-xxl-2 col-xl-2 col-lg-2 mb-3">
                            <label className="form-label">Quantity</label>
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

            <hr className="dropdown-divider my-4" />
            <h4 className="card-title mb-3">Services</h4>
            <div className="row" key="services">
              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">Service</label>
                <Field
                  name="service"
                  as="select"
                  className={
                    "form-control" +
                    (errors.service && touched.service
                      ? " is-invalid"
                      : "")
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    setFieldValue("service", val);
                    setIsFedex(val.startsWith("fedex;"));
                  }}
                >
                  {Object.entries(VENDOR_SERVICE_MAP).map(([service, serviceMap], i) => {
                    return <option value={service}>{serviceMap.vendor?.toUpperCase()} - {serviceMap.name}</option>
                  })}
                </Field>
                <ErrorMessage
                  name="service"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              {isFedex && (
                <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                  <label className="form-label">Package Type</label>
                  <Field
                    name="packageType"
                    as="select"
                    className="form-control"
                  >
                    {Object.entries(VENDOR_MAP.fedex.package_type_map).map(([value, obj], i) => {
                      return <option value={value} key={`pkg-type-${i}`}>{obj.name}</option>
                    })}
                  </Field>
                </div>
              )}

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">Signature</label>
                <Field
                  name="signatureType"
                  as="select"
                  className={
                    "form-control" +
                    (errors.signatureType && touched.signatureType
                      ? " is-invalid"
                      : "")
                  }
                >
                  <option value="">Not Required</option>
                  <option value="1">Signature Required</option>
                  <option value="2">Adult Signature Required</option>
                </Field>
                <ErrorMessage
                  name="signatureType"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">Declared Value (HKD)</label>
                <Field
                  name="declaredValue"
                  type="number"
                  className={
                    "form-control" +
                    (errors.declaredValue && touched.declaredValue
                      ? " is-invalid"
                      : "")
                  }
                />
                <ErrorMessage
                  name="declaredValue"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-6 col-xl-6 col-lg-6 mb-3">
                <label className="form-label">Duty & Tax (Pay By)</label>
                <Field
                  name="dutyAndTaxPayer"
                  as="select"
                  className={
                    "form-control" +
                    (errors.dutyAndTaxPayer && touched.dutyAndTaxPayer
                      ? " is-invalid"
                      : "")
                  }
                >
                  <option value="shipper">Shipper</option>
                  <option value="consignee">Consignee</option>
                </Field>
                <ErrorMessage
                  name="dutyAndTaxPayer"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Direct Delivery Only</label>
                <div className="form-check form-switch">
                  <Field
                    name="isDirectDeliveryOnly"
                    type="checkbox"
                    className="form-check-input"
                  />
                </div>
                <ErrorMessage
                  name="isDirectDeliveryOnly"
                  component="div"
                  className="invalid-feedback"
                />
              </div>
            </div>


            <div className="mt-3">
              {isLoading ? <Loader /> :
                <button
                  type="submit"
                  className="btn btn-primary mr-2"
                  disabled={isLoading}
                >
                  Quote Rate
                </button>
              }
            </div>
          </Form>
        )}
      </Formik>
    </>
  );
}
export default ShipmentRatingForm;
