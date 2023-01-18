import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";

const initialValues = {
    username: "",
    password: "",
    email: "",
    user_type: "user",
};

const validationSchema = Yup.object().shape({
    username: Yup.string().required("Username is required"),
    password: Yup.string().required("Password is required"),
    email: Yup.string().required("Email is required"),
    user_type: Yup.string().required("User type is required"),
});

function AccountCreateForm({onSubmit}) {
    return (
        <>
            <Formik
                initialValues={initialValues}
                validationSchema={validationSchema}
                onSubmit={onSubmit}
            >
                {({ errors, status, touched }) => (
                    <Form>
                        <h4 className="card-title mb-3">Account | Create From</h4>
                        <div className="row">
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
                                <label className="form-label">Email</label>
                                <Field
                                    name="email"
                                    type="text"
                                    className={
                                        "form-control" +
                                        (errors.email && touched.email
                                            ? " is-invalid"
                                            : "")
                                    }
                                />
                                <ErrorMessage
                                    name="email"
                                    component="div"
                                    className="invalid-feedback"
                                />
                            </div>

                            <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                <label className="form-label">User Type</label>
                                <Field
                                    name="user_type"
                                    as="select"
                                    className={
                                        "form-control" +
                                        (errors.user_type && touched.user_type
                                            ? " is-invalid"
                                            : "")
                                    }
                                >
                                    <option value="user">USER</option>
                                    <option value="admin">ADMIN</option>
                                </Field>
                                <ErrorMessage
                                    name="user_type"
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
                                Create
                            </button>
                        </div>
                    </Form>
                )}
            </Formik>
        </>
    );
}
export default AccountCreateForm;
