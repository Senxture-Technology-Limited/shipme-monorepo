import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";

const validationSchema = Yup.object().shape({
    display_name: Yup.string().required("Display name is required"),
});

function UserTierUpdateForm({userTier, onUpdate, onDelete, onCancel}) {
    return (
        <>
            <div display="none">
                <Formik
                    initialValues={userTier}
                    validationSchema={validationSchema}
                    onSubmit={onUpdate}
                >
                    {({ errors, status, touched }) => (
                        <Form>
                            <h4 className="card-title mb-3">User Tier | Update From</h4>
                            <div className="row">
                                <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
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
                                        onClick={() => {onDelete(userTier.id)}}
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
export default UserTierUpdateForm;
