import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";

const initialValues = {
    display_name: "",
};

const validationSchema = Yup.object().shape({
    display_name: Yup.string().required("Display name is required"),
});

function UserTierCreateForm({onSubmit}) {
    return (
        <>
            <Formik
                initialValues={initialValues}
                validationSchema={validationSchema}
                onSubmit={onSubmit}
            >
                {({ errors, status, touched }) => (
                    <Form>
                        <h4 className="card-title mb-3">User Tier | Create From</h4>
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
export default UserTierCreateForm;
