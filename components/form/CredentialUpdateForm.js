import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";

const validationSchema = Yup.object().shape({
    vendor: Yup.string().required("Vendor is required"),
    account_no: Yup.string().required("Account Number is required"),
    username: Yup.string().required("Username is required"),
    password: Yup.string().required("Password is required"),
    access_key: Yup.string().nullable(),
    display_name: Yup.string().required("Display name is required"),
});

function CredentialUpdateForm({credential, onUpdate, onDelete, onCancel}) {
    return (
        <>
            <div display="none">
                <Formik
                    initialValues={credential}
                    validationSchema={validationSchema}
                    onSubmit={onUpdate}
                >
                    {({ errors, status, touched }) => (
                        <Form>
                            <h4 className="card-title mb-3">Credential | Update From</h4>
                            <div className="row">
                                <Field name="id" type="hidden" className="form-control"></Field>
                                <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                    <label className="form-label">Vendor</label>
                                    <Field
                                        name="vendor"
                                        as="select"
                                        className={
                                            "form-control" +
                                            (errors.vendor && touched.vendor
                                                ? " is-invalid"
                                                : "")
                                        }
                                    >
                                        <option value="ups">UPS</option>
                                        <option value="dhl">DHL</option>
                                    </Field>
                                    <ErrorMessage
                                        name="vendor"
                                        component="div"
                                        className="invalid-feedback"
                                    />
                                </div>
                                
                                <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                    <label className="form-label">Account Number</label>
                                    <Field
                                        name="account_no"
                                        type="text"
                                        className={
                                            "form-control" +
                                            (errors.account_no && touched.account_no
                                                ? " is-invalid"
                                                : "")
                                        }
                                    />
                                    <ErrorMessage
                                        name="account_no"
                                        component="div"
                                        className="invalid-feedback"
                                    />
                                </div>

                                <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                    <label className="form-label">Username</label>
                                    <Field
                                        name="username"
                                        type="text"
                                        className={
                                            "form-control" +
                                            (errors.username && touched.username
                                                ? " is-invalid"
                                                : "")
                                        }
                                    />
                                    <ErrorMessage
                                        name="username"
                                        component="div"
                                        className="invalid-feedback"
                                    />
                                </div>

                                <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                    <label className="form-label">Password</label>
                                    <Field
                                        name="password"
                                        type="text"
                                        className={
                                            "form-control" +
                                            (errors.password && touched.password
                                                ? " is-invalid"
                                                : "")
                                        }
                                    />
                                    <ErrorMessage
                                        name="password"
                                        component="div"
                                        className="invalid-feedback"
                                    />
                                </div>

                                <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                    <label className="form-label">Access Key</label>
                                    <Field
                                        name="access_key"
                                        type="text"
                                        className={
                                            "form-control" +
                                            (errors.access_key && touched.access_key
                                                ? " is-invalid"
                                                : "")
                                        }
                                    />
                                    <ErrorMessage
                                        name="access_key"
                                        component="div"
                                        className="invalid-feedback"
                                    />
                                </div>

                                <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                    <label className="form-label">Display Name</label>
                                    <Field
                                        name="display_name"
                                        type="text"
                                        className={
                                            "form-control" +
                                            (errors.display_name && touched.display_name
                                                ? " is-invalid"
                                                : "")
                                        }
                                    />
                                    <ErrorMessage
                                        name="display_name"
                                        component="div"
                                        className="invalid-feedback"
                                    />
                                </div>
                            </div>
                            
                            <div className="mt-3">
                                <span className="pe-3">
                                    <button
                                        type="submit"
                                        className="btn btn-primary mr-2"
                                    >
                                        Update
                                    </button>
                                </span>
                                <span className="pe-3">
                                    <a
                                        onClick={() => {onDelete(credential.id)}}
                                        className="btn btn-secondary mr-2"
                                    >
                                        Delete
                                    </a>
                                </span>
                                <span className="pe-3">
                                    <a
                                        onClick={onCancel}
                                        className="btn btn-dark mr-2"
                                    >
                                        Cancel
                                    </a>
                                </span>
                            </div>
                        </Form>
                    )}
                </Formik>
            </div>
        </>
    );
}
export default CredentialUpdateForm;
