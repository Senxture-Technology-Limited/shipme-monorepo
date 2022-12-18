import { ErrorMessage, Field, Form, Formik } from "formik";
import Loader from "../elements/Loader";
import * as Yup from "yup";
import { useState } from "react";
import { addressService } from '../../services/address.service';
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
    dutyAndTaxPayer: "shipper",

    weight: 0,
    length: 0,
    width: 0,
    height: 0,
    pieces: 1,
    service: "07",
};

const validationSchema = Yup.object().shape({
    fromPostalCode: Yup.string().required("Postal code is required"),
    fromCountryCode: Yup.string().required("Country is required"),
    toPostalCode: Yup.string().required("Postal code is required"),
    toCountryCode: Yup.string().required("Country is required"),

    weight: Yup.number().required("Weight is required").positive(),
    length: Yup.number().required("Length is required").positive(),
    width: Yup.number().required("Width is required").positive(),
    height: Yup.number().required("Height is required").positive(),
    pieces: Yup.number().required("Pieces is required").positive(),
    service: Yup.string().required("Service is required"),
});

function ShipmentRatingForm({isLoading, onSubmit}) {
    let [fromCountryCode, setFromCountryCode] = useState("");
    let [fromPostalCode, setFromPostalCode] = useState("");

    let [toCountryCode, setToCountryCode] = useState("");
    let [toPostalCode, setToPostalCode] = useState("");

    let [fromSpAndCityList, setFromSpAndCityList] = useState([]);
    let [toSpAndCityList, setToSpAndCityList] = useState([]);


    const validateFromAddress = async (values, shouldAlert) => {
        if (values.fromCountryCode == "HK") {
            setFromSpAndCityList([])
            return true
        }

        let req = {
            "countryCode": values.fromCountryCode,
            "postalCode": values.fromPostalCode,
        }

        let resp = await addressService.validate(req);
    
        console.log(resp)
        if (resp.error) {
            setFromSpAndCityList([])
            if (shouldAlert) {
                alert("From Address: " + resp.error)
            }
            return false
        }

        setFromSpAndCityList([...new Set(resp.result.map(result => {
            return {
                "value": result.stateProvinceCode + ";" + result.city,
                "name": result.stateProvinceCode + " | " + result.city,
            }
        }))])

        return true
    }
    
    const validateToAddress = async (values, shouldAlert) => {
        if (values.toCountryCode == "HK") {
            setToSpAndCityList([])
            return true
        }

        let req = {
            "countryCode": values.toCountryCode,
            "postalCode": values.toPostalCode,
        }

        let resp = await addressService.validate(req)
        if (resp.error) {
            setToSpAndCityList([])
            if (shouldAlert) {
                alert("To Address: " + resp.error)
            }
            return false
        }

        setToSpAndCityList([...new Set(resp.result.map(result => {
            return {
                "value": result.stateProvinceCode + ";" + result.city,
                "name": result.stateProvinceCode + " | " + result.city,
            }
        }))])

        return true
    }

    const isHk = () => {
        return fromCountryCode == "HK"
    }

    console.log(Object.entries(countries.countries));

    return (
        <>
            <Formik
                initialValues={initialValues}
                validationSchema={validationSchema}
                onSubmit={(fields) => {
                    let v = {...fields}

                    if (!validateFromAddress(v, true)) {
                        return
                    }
                    if (fromSpAndCityList.length > 1 && v.fromSpAndCity == "") {
                        alert("Please select State/Province & City (From)")
                        return
                    }

                    if (!validateToAddress(v, true)) {
                        return
                    }
                    if (toSpAndCityList.length > 1 && v.toSpAndCity == "") {
                        alert("Please select State/Province & City (To)")
                        return
                    }

                    let fromSpAndCity = (v.fromSpAndCity ? v.fromSpAndCity : "").split(";")
                    v["fromStateProvinceCode"] = fromSpAndCity[0]
                    v["fromCity"] = fromSpAndCity.length > 1 ? fromSpAndCity[1] : ""
                    
                    let toSpAndCity = (v.toSpAndCity ? v.toSpAndCity : "").split(";")
                    v["toStateProvinceCode"] = toSpAndCity[0]
                    v["toCity"] = toSpAndCity.length > 1 ? toSpAndCity[1] : ""

                    onSubmit(v)
                }}
            >
                {({ errors, status, touched, values }) => (
                    <Form>
                        <h4 className="card-title mb-3">Address (From)</h4>
                        <div className="row">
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
                                    onBlur={() => {
                                        if (values.fromCountryCode != fromCountryCode) {
                                            setFromCountryCode(values.fromCountryCode)
                                            validateFromAddress(values, false, false)
                                        }
                                    }}
                                >
                                    <option value="">-- SELECT --</option>
                                    {Object.entries(countries.countries).map(([alpha2, country]) => {
                                        return <option value={alpha2}>{alpha2 + " - " + country.name}</option>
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
                                        if (values.fromPostalCode != fromPostalCode) {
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
                                        fromSpAndCityList.map(spAndCity => {
                                            return <option value={spAndCity.value}>{spAndCity.name}</option>
                                        })
                                    }
                                </Field>
                                <ErrorMessage
                                    name="fromSpAndCity"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>
                        </div>

                        <h4 className="card-title mb-3">Address (To)</h4>
                        <div className="row">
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
                                        if (values.toCountryCode != toCountryCode) {
                                            setToCountryCode(values.toCountryCode)
                                            validateToAddress(values, false, false)
                                        }
                                    }}
                                >
                                    <option value="">-- SELECT --</option>
                                    {Object.entries(countries.countries).map(([alpha2, country]) => {
                                        return <option value={alpha2}>{alpha2 + " - " + country.name}</option>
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
                                        if (values.toPostalCode != toPostalCode) {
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
                                        toSpAndCityList.map(spAndCity => {
                                            return <option value={spAndCity.value}>{spAndCity.name}</option>
                                        })
                                    }
                                </Field>
                                <ErrorMessage
                                    name="toSpAndCity"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>
                        </div>

                        <hr className="dropdown-divider my-4" />
                        <h4 className="card-title mb-3">Additional Service</h4>
                        <div className="row">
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
                        </div>

                        <hr className="dropdown-divider my-4" />
                        <h4 className="card-title mb-3">Details</h4>
                        <div className="row">
                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Weight ({isHk() ? "KG" : "Pounds"})</label>
                                <Field
                                    name="weight"
                                    type="number"
                                    className={
                                        "form-control" +
                                        (errors.weight && touched.weight
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="weight"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Length ({isHk() ? "CM" : "IN"})</label>
                                <Field
                                    name="length"
                                    type="number"
                                    className={
                                        "form-control" +
                                        (errors.length && touched.length
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="length"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Width ({isHk() ? "CM" : "IN"})</label>
                                <Field
                                    name="width"
                                    type="number"
                                    className={
                                        "form-control" +
                                        (errors.width && touched.width
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="width"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Height ({isHk() ? "CM" : "IN"})</label>
                                <Field
                                    name="height"
                                    type="number"
                                    className={
                                        "form-control" +
                                        (errors.height && touched.height
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="height"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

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
                                >
                                    <option value="65">UPS Saver</option>
                                    <option value="08">UPS Expedited</option>
                                    <option value="07">UPS Express</option>
                                    <option value="96">UPS Worldwide Express Freight</option>
                                </Field>
                                <ErrorMessage
                                    name="service"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Pieces</label>
                                <Field
                                    name="pieces"
                                    type="number"
                                    className={
                                        "form-control" +
                                        (errors.pieces && touched.pieces
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="pieces"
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
