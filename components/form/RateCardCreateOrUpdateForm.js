import { UploadOutlined } from '@ant-design/icons';
import { Upload, Form, theme, Row, Col, Select, Input, Button, DownOutlined, Switch } from "antd";
import { useState } from "react";
import csv from "../../utils/csv";
import { countries } from 'countries-list';
const { Option } = Select;
import { rateCardService } from "../../services/rate.card.service";
import { zoneService } from "../../services/zone.service";
import { RATE_CARD_COLLECTION_TYPE, RULES } from '../../services/constants';

const FEDEX_PACKAGE_TYPE_OPTIONS = [
  { value: "", label: "Standard (YOUR_PACKAGING)" },
  { value: "FEDEX_ENVELOPE", label: "FedEx Envelope (信封)" },
  { value: "FEDEX_PAK", label: "FedEx Pak (文件袋)" },
];

function RateCardCreateOrUpdateForm({ collection, vendorServiceMap, onSubmit, submitLabel }) {
  const { token } = theme.useToken();
  const [form] = Form.useForm();
  const [isFedex, setIsFedex] = useState(collection?.vendor === "fedex");

  const onFinish = (values) => {
    let reader = new FileReader();
    reader.onload = (e) => {
      let rateCardList = [];
      let [vendor, _] = form.getFieldValue("vendor_service").split(";")
      let zoneMap = zoneService.getZoneMap(vendor);

      const rows = csv.csvToJSON({ csv: e.target.result });
      try {
        rows.forEach((row) => {
          let obj = {
            countryMap: {},
            zoneMap: {}
          }

          Object.entries(row).forEach(([key, value]) => {
            key = key.replace(/ /g, "").toUpperCase()
            value = value.trim().replace(/,/g, "")
            if (key === "WEIGHT") {
              let arr = value.replace(">", "").split("-")
              obj["weight_from"] = arr[0]
              if (arr.length > 1) {
                obj["weight_till"] = arr[1]
              } else if (!value.includes(">")) {
                obj["weight_till"] = arr[0]
              }

              if (isNaN(obj["weight_from"]) || obj["weight_from"] <= 0) {
                throw new Error("Invalid weight: " + obj["weight_from"])
              } else {
                obj["weight_from"] = parseFloat(obj["weight_from"])
              }

              if (obj["weight_till"] && (isNaN(obj["weight_till"]) || obj["weight_till"] <= 0)) {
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
            } else if (zoneMap[key]) {
              if (isNaN(value) || value <= 0) {
                throw new Error("Invalid price: " + value)
              } else {
                obj.zoneMap[key] = parseFloat(value)
              }
            } else {
              throw new Error("Invalid column: " + key)
            }
          })
          rateCardList.push(obj)
        })

        rateCardService.createOrUpdate({
          collectionId: collection?.collection_id,
          name: values.name,
          vendorService: values.vendor_service,
          delivery_type: values.delivery_type,
          collectionType: values.collection_type,
          isPublic: values.public,
          packageType: values.package_type || null,
          rateCardList: rateCardList
        }).then(resp => {
          form.resetFields()
          onSubmit(resp)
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
    }
    reader.readAsText(values.csv.file.originFileObj);
  }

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
        initialValues={{
          name: collection?.name,
          vendor_service: collection?.vendor && collection?.vendor_service ? `${collection.vendor};${collection?.vendor_service}` : null,
          delivery_type: collection?.delivery_type,
          public: collection?.public,
          package_type: collection?.package_type || "",
        }}
      >
        <Form.Item
          name={`name`}
          label={`Name`}
          rules={[
            {
              required: true,
              message: 'Missing Name!',
            },
          ]}
        >
          <Input />
        </Form.Item>
        <br />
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
          <Select onChange={(value) => setIsFedex(value?.startsWith("fedex;"))}>
            {
              Object.entries(vendorServiceMap).map(([key, name]) => (
                <Option value={key}>{name}</Option>
              ))
            }
          </Select>
        </Form.Item>
        <br />
        {isFedex && (
          <>
            <Form.Item
              name={`package_type`}
              label={`Package Type`}
            >
              <Select>
                {FEDEX_PACKAGE_TYPE_OPTIONS.map((opt) => (
                  <Option key={opt.value} value={opt.value}>{opt.label}</Option>
                ))}
              </Select>
            </Form.Item>
            <br />
          </>
        )}
        <Form.Item
          name={`delivery_type`}
          label={`Delivery Type (Import/Export)`}
          rules={[
            {
              required: true,
              message: 'Missing Delivery Type!',
            },
          ]}
        >
          <Select>
            <Option value="import">IMPORT</Option>
            <Option value="export">EXPORT</Option>
          </Select>
        </Form.Item>
        <br />
        <Form.Item
          name={`collection_type`}
          label={`Collection Type`}
          rules={[RULES.required]}
        >
          <Select>
            {
              Object.values(RATE_CARD_COLLECTION_TYPE).map((key) => { return <Option value={key}>{key.toUpperCase()}</Option> })
            }
          </Select>
        </Form.Item>
        <br />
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
        <br />
        <Form.Item
          name={`public`}
          label={`Public`}
          rules={[]}
          valuePropName="checked"
        >
          <Switch/>
        </Form.Item>

        <Form.Item>
          <br></br>
          <Button type="primary" htmlType="submit">
            {submitLabel || (collection ? "Replace Existing Rates" : "Create Rate Card")}
          </Button>
        </Form.Item>
      </Form>
    </>
  );
}
export default RateCardCreateOrUpdateForm;
