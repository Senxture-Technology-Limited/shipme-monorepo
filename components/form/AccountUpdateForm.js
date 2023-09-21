import { ErrorMessage, Field, Form, Formik } from "formik";
import * as Yup from "yup";
import { vendorService } from "../../services/vendor.service";
import { addressService } from "../../services/address.service";
import { useEffect, useState } from "react";
import { Collapse, Row, Col, Divider, List, Typography, Button, Table } from "antd";

const { Panel } = Collapse;

const validationSchema = Yup.object().shape({
  email: Yup.string().required("Email is required"),
  name: Yup.string().required("Name is required"),
  user_type: Yup.string().required("User type is required"),
  blocked: Yup.boolean(),
  order_auto_approve: Yup.boolean(),
});

export default function AccountUpdateForm({ account, userTierList, onUpdate, onDelete, onCancel }) {
  const vendorServiceMap = vendorService.getVendorServiceMap()
  if (!account.order_auto_approve) account.order_auto_approve = false;
  if (!account.config) account.config = {}
  if (!account.config.vendor_service) account.config.vendor_service = {}

  const [userAddressList, setUserAddressList] = useState([]);

  useEffect(() => {
    addressService.getUserAddressList({ userId: account.id, userType: "admin" }).then((resp) => {
      setUserAddressList(resp.data)
    })
  }, []);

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
                    name="blocked"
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

                <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
                  <Collapse>
                    <Panel header="User Address" key="user_address">
                      <div className="row mb-3">
                        <div className="col-12 mb-3">
                          <label className="form-label">Main Address (Export From)</label>
                          <Field
                            name="export_from_address_id"
                            as="select"
                            className="form-control"
                          >
                            <option value={null}>-- Select --</option>
                            {
                              userAddressList.map((addr) => {
                                return <option value={addr.id}>{addr.name},{addr.company},{addr.country_a2},{addr.city},{addr.line1},{addr.line2},{addr.line3}</option>
                              })
                            }
                          </Field>
                        </div>
                        <div className="col-12">
                          <label className="form-label">Main Address (Export To)</label>
                          <Field
                            name="export_to_address_id"
                            as="select"
                            className="form-control"
                          >
                            <option value={null}>-- Select --</option>
                            {
                              userAddressList.map((addr) => {
                                return <option value={addr.id}>{addr.name},{addr.company},{addr.country_a2},{addr.city},{addr.line1},{addr.line2},{addr.line3}</option>
                              })
                            }
                          </Field>
                        </div>
                      </div>

                      <Row>
                        <Col span={24} offset={0} className="mb-3">
                          <label className="form-label">Addresses</label>

                          <List
                            bordered
                            dataSource={userAddressList}
                            renderItem={(addr) => (
                              <List.Item>{addr.name},{addr.company},{addr.country_a2},{addr.city},{addr.line1},{addr.line2},{addr.line3}</List.Item>
                            )}
                          />
                        </Col>
                      </Row>
                    </Panel>

                    <Panel header="User Configuration" key="user_config">
                      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                        <label className="form-label">Vendor Service</label>
                        <Table
                          dataSource={Object.entries(vendorServiceMap)}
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
                                return value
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
                    </Panel>
                  </Collapse>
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

