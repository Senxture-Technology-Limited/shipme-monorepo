import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";

const validationSchema = Yup.object().shape({
  email: Yup.string().required("Email is required"),
  name: Yup.string().required("Name is required"),
  user_type: Yup.string().required("User type is required"),
  blocked: Yup.boolean(),
});

function AccountUpdateForm({account, onUpdate, onDelete, onCancel}) {
    return (
        <>
            <div display="none">
                <Formik
                    initialValues={account}
                    validationSchema={validationSchema}
                    onSubmit={onUpdate}
                >
                    {({ errors, status, touched }) => (
                        <Form>
                            <h4 className="card-title mb-3">Account | Update From</h4>
                            <div className="row">
                                <Field name="id" type="hidden" className="form-control"></Field>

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
                                    <label className="form-label">Name</label>
                                    <Field
                                        name="name"
                                        type="text"
                                        className={
                                            "form-control" +
                                            (errors.name && touched.name
                                                ? " is-invalid"
                                                : "")
                                        }
                                    />
                                    <ErrorMessage
                                        name="name"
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

                                <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                                  <label className="form-label">Blocked</label>
                                  <div className="form-check form-switch">
                                    <Field
                                      name="blocked"
                                      type="checkbox"
                                      className="form-check-input"
                                    />
                                  </div>
                                  <ErrorMessage
                                      name="user_type"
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
export default AccountUpdateForm;
