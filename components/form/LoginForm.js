import { useRouter } from 'next/router';
import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";
import React, { useEffect } from "react";

import { userService } from '../../services/user.service';

const initialValues = {
    email: "",
    password: "",
};

const SigninFormSchema = Yup.object().shape({
    email: Yup.string().email("Email is invalid").required("Email is required"),
    password: Yup.string()
        .min(6, "Password must be at least 6 characters")
        .required("Password is required"),
});

function LoginForm({
  defaultReturnUrl,
  defaultLoginUrl,
  userType = null,
}) {
    const router = useRouter();

    if (userService.userValue) {
      userService.logout(defaultLoginUrl);
    }

    return (
        <>
            <Formik
                initialValues={initialValues}
                validationSchema={SigninFormSchema}
                onSubmit={(fields) => {
                    return userService.login(fields.email, fields.password, userType)
                        .then(() => {
                          // get return url from query parameters or default to '/'
                          const returnUrl = router.query.returnUrl || defaultReturnUrl;
                          router.push(returnUrl);
                        })
                        .catch((error) => {alert("invalid email or password")});
                }}
            >
                {({ errors, status, touched }) => (
                    <Form>
                        <div className="row">
                            <div className="col-12 mb-3">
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

                            <div className="col-12 mb-3">
                                <label className="form-label">Password</label>
                                <Field
                                    name="password"
                                    type="password"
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
                            <div className="invalid-feedback">{errors.firstName?.message}</div>
                            <div className="col-6">
                                {/* <div className="form-check">
                                <Field
                                    type="checkbox"
                                    name="acceptTerms"
                                    className={
                                        "form-check-input "
                                    }
                                />
                                <label
                                    className="form-check-label"
                                >
                                    Remember me
                                </label>
                                </div> */}
                            </div>
                            <div className="col-6 text-end">
                                {/* <a href="/reset">Forgot Password?</a> */}
                            </div>
                        </div>

                        <div className="mt-3 d-grid gap-2">
                            <button
                                type="submit"
                                className="btn btn-primary mr-2"
                            >
                                Sign In
                            </button>
                        </div>
                    </Form>
                )}
            </Formik>
        </>
    );
}
export default LoginForm;
