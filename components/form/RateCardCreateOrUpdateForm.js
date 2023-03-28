import { UploadOutlined } from '@ant-design/icons';
import { Upload, Form, theme, Row, Col, Select, Input, Button, DownOutlined } from "antd";
import csv from "../../utils/csv";
import { countries } from 'countries-list';
const { Option } = Select;
import { rateCardService } from "../../services/rate.card.service";

function RateCardCreateOrUpdateForm({ vendorServiceMap, userTierMap, onSubmit }) {
  const { token } = theme.useToken();
  const [form] = Form.useForm();

  const onFinish = (values) => {
    let reader = new FileReader();
    reader.onload = (e) => {
      let rateCardList = [];

      const rows = csv.csvToJSON(e.target.result);
      try {
        rows.forEach((row) => {
          let obj = {
            countryMap: {}
          }
          Object.entries(row).forEach(([key, value]) => {
            key = key.trim().toUpperCase()
            value = value.trim()
            if (key === "WEIGHT") {
              [obj["weight_from"], obj["weight_till"]] = value.split("-")
              console.log(obj["weight_from"], obj["weight_till"])
              if (isNaN(obj["weight_from"]) || obj["weight_from"] <= 0) {
                throw new Error("Invalid weight: " + obj["weight_from"])
              } else {
                obj["weight_from"] = parseFloat(obj["weight_from"])
              }

              if (isNaN(obj["weight_till"]) || obj["weight_till"] <= 0) {
                throw new Error("Invalid weight: " + obj["weight_till"])
              } else {
                obj["weight_till"] = parseFloat(obj["weight_till"])
              }
            } else if (countries[key]) {
              if (isNaN(value) || value <= 0) {
                throw new Error("Invalid price: " + value)
              } else {
                obj.countryMap[key] = parseFloat(value)
              }
            } else {
              throw new Error("Invalid column")
            }
          })
          rateCardList.push(obj)
        })
      } catch (e) {
        form.setFields([
          {
            name: 'csv',
            value: values.csv,
            errors: [e.message],
          },
        ]);
      }

      rateCardService.createOrUpdate({ vendorService: values.vendor_service, userTier: values.user_tier, rateCardList }).then(resp => {
        onSubmit(resp);
      })
    }
    reader.readAsText(values.csv.file.originFileObj);
  }
  console.log(Object.entries(vendorServiceMap))

  return (
    <>
      <Form
        form={form}
        name="advanced_search"
        style={{
          maxWidth: 'none',
          background: token.colorFillAlter,
          borderRadius: token.borderRadiusLG,
          padding: 24,
        }}
        onFinish={onFinish}
      >
        <Form.Item
          name={`user_tier`}
          label={`User Tier`}
          rules={[
            {
              required: true,
              message: 'Missing User Tier!',
            },
          ]}
        >
          <Select>
            {
              Object.entries(userTierMap).map(([key, name]) => (
                <Option value={key}>{name}</Option>
              ))
            }
          </Select>
        </Form.Item>
        <Form.Item
          name={`vendor_service`}
          label={`Vendor Service`}
          rules={[
            {
              required: true,
              message: 'Missing Vendor Service!',
            },
          ]}
        >
          <Select>
            {
              Object.entries(vendorServiceMap).map(([key, name]) => (
                <Option value={key}>{name}</Option>
              ))
            }
          </Select>
        </Form.Item>
        <Form.Item
          name={`csv`}
          label={`CSV`}
          rules={[
            {
              required: true,
              message: 'Missing CSV!',
            },
          ]}
        >
          <Upload
            accept='.csv'
            maxCount={1}
          >
            <Button icon={<UploadOutlined />}>Click to upload</Button>
          </Upload>
        </Form.Item>

        <Form.Item>
          <br></br>
          <Button type="primary" htmlType="submit">
            Submit
          </Button>
        </Form.Item>
      </Form>

      {/* <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={onSubmit}
      >
        {({ errors, status, touched }) => (
          <Form>
            <h4 className="card-title mb-3">Rate Card Create Or Update Form</h4>
            <div className="row">
              <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
                <label className="form-label">Vendor Service</label>
                <Field
                  name="vendor_service"
                  as="select"
                  className={
                    "form-control" +
                    (errors.vendor_service && touched.vendor_service
                      ? " is-invalid"
                      : "")
                  }
                >
                  {
                    Object.entries(vendorServiceMap).map(([value, name]) => {
                      <option value={value}>{name}</option>
                    })
                  }
                </Field>
                <ErrorMessage
                  name="vendor_service"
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
                  {
                    Object.entries(userTierMap).map(([value, name]) => {
                      <option value={value}>{name}</option>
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
                <label className="form-label">CSV</label>
                <Upload
                  maxCount={1}
                  accept=".csv"
                  onChange={({ file, fileList }) => {
                    if (file.status !== 'uploading') {
                      let reader = new FileReader();
                      reader.onload = (e) => {
                        let obj = csv.csvToJSON(e.target.result)
                        setFieldValue("csv", obj)
                      }
                      reader.readAsText(file.originFileObj);
                    }
                  }}
                  className={
                    "form-control" +
                    (errors.user_tier && touched.user_tier
                      ? " is-invalid"
                      : "")
                  }
                >
                  <span>
                    <UploadOutlined style={{ paddingRight: "10px" }} />
                    Upload CSV
                  </span>
                </Upload>
                <ErrorMessage
                  name="csv"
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
                Create Or Update
              </button>
            </div>
          </Form>
        )}
      </Formik> */}
    </>
  );
}
export default RateCardCreateOrUpdateForm;
