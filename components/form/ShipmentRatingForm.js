import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";

const initialValues = {
    fromAddressLine: "",
    fromCity: "",
    fromStateProvinceCode: "",
    fromPostalCode: "",
    fromCountryCode: "",

    toAddressLine: "",
    toCity: "",
    toStateProvinceCode: "",
    toPostalCode: "",
    toCountryCode: "",

    weight: 0,
    length: 0,
    width: 0,
    height: 0,
    service: "",
};

const validationSchema = Yup.object().shape({
    fromAddressLine: Yup.string(),
    fromCity: Yup.string(),
    fromStateProvinceCode: Yup.string(),
    fromPostalCode: Yup.string().required("Postal code is required"),
    fromCountryCode: Yup.string().required("Country is required"),

    toAddressLine: Yup.string(),
    toCity: Yup.string(),
    toStateProvinceCode: Yup.string(),
    toPostalCode: Yup.string().required("Postal code is required"),
    toCountryCode: Yup.string().required("Country is required"),

    weight: Yup.number().required("Weight is required").positive(),
    length: Yup.number().required("Length is required").positive(),
    width: Yup.number().required("Width is required").positive(),
    height: Yup.number().required("Height is required").positive(),
    service: Yup.string().required("Service is required"),
});

function ShipmentRatingForm({onSubmit}) {
    return (
        <>
            <Formik
                initialValues={initialValues}
                validationSchema={validationSchema}
                onSubmit={onSubmit}
            >
                {({ errors, status, touched }) => (
                    <Form>
                        <h4 className="card-title mb-3">Address | Ship From</h4>
                        <div className="row">
                            <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                                <label className="form-label">Address Line</label>
                                <Field
                                    name="fromAddressLine"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.fromAddressLine && touched.fromAddressLine
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="fromAddressLine"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">City</label>
                                <Field
                                    name="fromCity"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.fromCity && touched.fromCity
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="fromCity"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">State Province Code</label>
                                <Field
                                    name="fromStateProvinceCode"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.fromStateProvinceCode && touched.fromStateProvinceCode
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="fromStateProvinceCode"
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
                                />
                                <ErrorMessage
                                    name="fromPostalCode"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Country</label>
                                <Field
                                    name="fromCountryCode"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.fromCountryCode && touched.fromCountryCode
                                            ? " is-invalid"
                                            : "")
                                    }
                                    placeholder={"Country Code in Alpha2 (e.g. US)"}
                                />
                                <ErrorMessage
                                    name="fromCountryCode"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>
                        </div>

                        <hr className="dropdown-divider my-4" />
                        <h4 className="card-title mb-3">Address | Ship To</h4>
                        <div className="row">
                            <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                                <label className="form-label">Address Line</label>
                                <Field
                                    name="toAddressLine"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.toAddressLine && touched.toAddressLine
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="toAddressLine"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">City</label>
                                <Field
                                    name="toCity"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.toCity && touched.toCity
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="toCity"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">State Province Code</label>
                                <Field
                                    name="toStateProvinceCode"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.toStateProvinceCode && touched.toStateProvinceCode
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="toStateProvinceCode"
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
                                />
                                <ErrorMessage
                                    name="toPostalCode"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Country</label>
                                <Field
                                    name="toCountryCode"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.toCountryCode && touched.toCountryCode
                                            ? " is-invalid"
                                            : "")
                                    }
                                    placeholder={"Country Code in Alpha2 (e.g. US)"}
                                />
                                <ErrorMessage
                                    name="toCountryCode"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>
                        </div>

                        <hr className="dropdown-divider my-4" />
                        <h4 className="card-title mb-3">Details</h4>
                        <div className="row">
                            <div className="col-xxl-3 col-xl-3 col-lg-3 mb-3">
                                <label className="form-label">Weight (Pounds)</label>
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
                                <label className="form-label">Length (Inch)</label>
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
                                <label className="form-label">Width (Inch)</label>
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
                                <label className="form-label">Height (Inch)</label>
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
                                    <option value="01">Next Day Air</option>
                                    <option value="02">2nd Day Air</option>
                                    <option value="03">Ground</option>
                                    <option value="12">3 Day Select </option>
                                    <option value="13">Next Day Air Saver</option>
                                    <option value="14">UPS Next Day Air Early</option>
                                    <option value="59">2nd Day Air A.M.</option>
                                </Field>
                                <ErrorMessage
                                    name="service"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>
                        </div>
                        
                        <div className="mt-3">
                            <button
                                type="submit"
                                className="btn btn-primary mr-2"
                            >
                                Quote Rate
                            </button>
                        </div>
                    </Form>
                )}
            </Formik>
        </>
    );
}
export default ShipmentRatingForm;
