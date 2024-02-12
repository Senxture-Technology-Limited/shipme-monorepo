import { Table } from "antd";
import { vendorService } from "../../services/vendor.service";

import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";

import getConfig from 'next/config';
import { VENDOR_SERVICE_MAP } from "../constants/vendor";
const { publicRuntimeConfig } = getConfig();
const defaultIsCompanyNameEditable = publicRuntimeConfig.defaultIsCompanyNameEditable;

const defaultInitialValues = {
  acct_no: "",
  email: "",
  password: "",
  name: "",
  user_type: "user",
  user_tier: "",
  order_auto_approve: false,
  config: {
    is_company_name_editable: defaultIsCompanyNameEditable,
  },
  main_address: {},
};

const validationSchema = Yup.object().shape({
  acct_no: Yup.string().required("Account number is required"),
  email: Yup.string().email("Email is invalid").required("Email is required"),
  password: Yup.string().test('len', 'Password must be at least 6 characters"', val => val?.length >= 6).required("Password is required"),
  name: Yup.string().required("Name is required"),
  user_type: Yup.string().required("User type is required"),
  user_tier: Yup.string().when("user_type", { is: "user", then: Yup.string().required("User type is required") }),
  order_auto_approve: Yup.boolean().required("Order Auto Approve is required"),
});

function AccountCreateForm({ userTierList, onSubmit }) {
  const vendorServiceMap = VENDOR_SERVICE_MAP
  const vendorServiceList = Object.entries(vendorServiceMap)
  let initialValues = { ...defaultInitialValues }
  initialValues.config = {
    ...initialValues.config,
    vendor_service: vendorServiceList.reduce((obj, [key, value]) => { obj[key] = true; return obj }, {})
  }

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
                <label className="form-label">Account Number</label>
                <Field
                  name="acct_no"
                  type="text"
                  className={
                    "form-control" +
                    (errors.acct_no && touched.acct_no
                      ? " is-invalid"
                      : "")
                  }
                />
                <ErrorMessage
                  name="acct_no"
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
                <label className="form-label">User Tier</label>
                <Field
                  name="user_tier"
                  as="select"
                  className={
                    "form-control" +
                    (errors.user_tier && touched.user_tier
                      ? " is-invalid"
                      : "")
                  }
                >
                  <option value="">-- Select --</option>
                  {
                    userTierList.map((data) => {
                      return <option value={data.id}>{data.userTier.display_name}</option>
                    })
                  }
                </Field>
                <ErrorMessage
                  name="user_tier"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Order Auto Approve</label>
                <div className="form-check form-switch">
                  <Field
                    name="order_auto_approve"
                    type="checkbox"
                    className="form-check-input"
                  />
                </div>
                <ErrorMessage
                  name="order_auto_approve"
                  component="div"
                  className="invalid-feedback"
                />
              </div>
              
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Company Name Editable</label>
                <div className="form-check form-switch">
                  <Field
                    name="config.is_company_name_editable"
                    type="checkbox"
                    className="form-check-input"
                  />
                </div>
                <ErrorMessage
                  name="config.is_company_name_editable"
                  component="div"
                  className="invalid-feedback"
                />
              </div>

              <hr className="dropdown-divider my-4" />

              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Vendor Service</label>
                <Table
                  dataSource={vendorServiceList}
                  columns={[
                    {
                      title: 'Enable',
                      key: 'enable',
                      render: (_, [key, value]) => {
                        return <>
                          <div className="form-check form-switch">
                            <Field
                              name={`config.vendor_service.${key}`}
                              type="checkbox"
                              className="form-check-input"
                            />
                          </div>
                        </>
                      }
                    },
                    {
                      title: 'Service',
                      key: 'service',
                      render: (_, [key, value]) => {
                        return value.vendor?.toUpperCase() + ' - ' + value.name
                      }
                    },
                    {
                      title: 'Default',
                      key: 'default',
                      render: (_, [key, value]) => {
                        return <>
                          <div className="form-check form-switch">
                            <Field
                              name={`config.vendor_service.default`}
                              type="radio"
                              className="form-check-input"
                              value={key}
                            />
                          </div>
                        </>
                      }
                    }
                  ]}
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
