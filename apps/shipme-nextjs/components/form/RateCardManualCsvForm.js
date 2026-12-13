import { PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { Button, Form, Input, Modal, Select, Space, Upload } from "antd";
import { countries } from "countries-list";
import BigNumber from "bignumber.js";
import { useState } from "react";
import { VENDOR_MAP } from "../constants/vendor";
import { RATE_CARD_COLLECTION_TYPE, RATE_CARD_WILDCARD } from "../../services/constants";
import { vendorService } from "../../services/vendor.service";
import { zoneService } from "../../services/zone.service";
import csv from "../../utils/csv";

const { Option } = Select;
const FALLBACK_CURRENCIES = ["HKD", "USD", "EUR", "GBP", "CNY", "JPY", "AUD", "CAD", "SGD"];
const CURRENCY_OPTIONS = typeof Intl.supportedValuesOf === "function"
  ? Intl.supportedValuesOf("currency")
  : FALLBACK_CURRENCIES;

export default function RateCardManualCsvForm({ onCreate, saving, needsIncomingType }) {
  const [form] = Form.useForm();
  const [open, setOpen] = useState(false);
  const vendorServiceValue = Form.useWatch("vendor_service", form);
  const isFedex = vendorServiceValue?.startsWith("fedex;");
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const createDraft = async (values) => {
    try {
      const file = values.csv?.[0]?.originFileObj || values.csv?.[0];
      const table = await parseManualCsv(file, values);
      await onCreate(table, values.collection_type);
      form.resetFields();
      setOpen(false);
    } catch (error) {
      form.setFields([{
        name: "csv",
        value: values.csv,
        errors: [error?.message || "Unable to read CSV"],
      }]);
    }
  };

  return (
    <div style={{ marginTop: 16 }}>
      <Button icon={<PlusOutlined />} onClick={() => setOpen(true)}>
        Add CSV Rate Card
      </Button>
      <Modal
        title="Add CSV Rate Card"
        open={open}
        footer={null}
        width={720}
        destroyOnClose
        onCancel={() => {
          form.resetFields();
          setOpen(false);
        }}
      >
        <Form
          form={form}
          layout="vertical"
          requiredMark="optional"
          initialValues={{
            delivery_type: "export",
            package_type: "",
            currency: "HKD",
            weight_unit: "KGS",
          }}
          onFinish={createDraft}
        >
          <Form.Item
            name="name"
            label="Name"
            rules={[{ max: 255, message: "Name must be 255 characters or fewer" }]}
          >
            <Input placeholder="Rate card name" />
          </Form.Item>

          {needsIncomingType && (
            <Form.Item
              name="collection_type"
              label="Rate card type"
              rules={[{ required: true, message: "Select a rate card type" }]}
            >
              <Select placeholder="Select freight or total">
                {Object.values(RATE_CARD_COLLECTION_TYPE).map((type) => (
                  <Option key={type} value={type}>{type.toUpperCase()}</Option>
                ))}
              </Select>
            </Form.Item>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: "0 16px" }}>
            <Form.Item
              name="vendor_service"
              label="Vendor Service"
              rules={[{ required: true, message: "Select a vendor service" }]}
            >
              <Select showSearch optionFilterProp="children" placeholder="Select vendor service">
                {Object.entries(vendorServiceMap).map(([value, label]) => (
                  <Option key={value} value={value}>{label}</Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item
              name="delivery_type"
              label="Direction"
              rules={[{ required: true, message: "Select a direction" }]}
            >
              <Select>
                <Option value="import">IMPORT</Option>
                <Option value="export">EXPORT</Option>
                <Option value={RATE_CARD_WILDCARD}>ANY (*)</Option>
              </Select>
            </Form.Item>
            {isFedex && (
              <Form.Item
                name="package_type"
                label="Package Type"
              >
                <Select>
                  <Option value="">General</Option>
                  {Object.entries(VENDOR_MAP.fedex.package_type_map)
                    .filter(([value]) => value !== "YOUR_PACKAGING")
                    .map(([value, item]) => (
                      <Option key={value} value={value}>{item.name}</Option>
                    ))}
                </Select>
              </Form.Item>
            )}
            <Form.Item
              name="currency"
              label="Currency"
              rules={[{ required: true, message: "Select a currency" }]}
            >
              <Select showSearch options={CURRENCY_OPTIONS.map((value) => ({ value, label: value }))} />
            </Form.Item>
            <Form.Item
              name="weight_unit"
              label="Weight Unit"
              rules={[{ required: true, message: "Select a weight unit" }]}
            >
              <Select>
                <Option value="KGS">KGS</Option>
                <Option value="LBS">LBS</Option>
              </Select>
            </Form.Item>
          </div>

          <Form.Item
            name="csv"
            label="CSV"
            valuePropName="fileList"
            getValueFromEvent={(event) => Array.isArray(event) ? event : event?.fileList}
            rules={[{ required: true, message: "Select a CSV file" }]}
          >
            <Upload accept=".csv,text/csv" maxCount={1} beforeUpload={() => false}>
              <Button icon={<UploadOutlined />}>Select CSV</Button>
            </Upload>
          </Form.Item>
          <Space style={{ width: "100%", justifyContent: "flex-end" }}>
            <Button
              onClick={() => {
                form.resetFields();
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button type="primary" htmlType="submit" loading={saving}>
              Add CSV Rate Card
            </Button>
          </Space>
        </Form>
      </Modal>
    </div>
  );
}

async function parseManualCsv(file, values) {
  if (!file) throw new Error("Select a CSV file");
  const content = await readFile(file);
  const rows = csv.csvToJSON({ csv: content }).filter((row) => (
    Object.values(row).some((value) => String(value || "").trim())
  ));
  if (!rows.length) throw new Error("The CSV has no rate rows");

  const [vendor, service] = values.vendor_service.split(";");
  const zoneMap = zoneService.getZoneMap(vendor);
  const rates = [];
  let destinationCount = 0;

  rows.forEach((row, rowIndex) => {
    let weightFrom = null;
    let weightTill = null;
    const destinations = [];

    Object.entries(row).forEach(([rawKey, rawValue]) => {
      const key = rawKey.replace(/ /g, "").toUpperCase();
      const value = String(rawValue || "").trim().replace(/,/g, "");
      if (key === "WEIGHT") {
        const range = parseWeight(value, rowIndex);
        weightFrom = range.weightFrom;
        weightTill = range.weightTill;
        return;
      }

      let toCodeType = null;
      if (countries[key] || key === RATE_CARD_WILDCARD) toCodeType = "country_alpha_2";
      else if (zoneMap[key]) toCodeType = "zone";
      else throw new Error(`Invalid column: ${rawKey}`);

      const isPercentage = value.endsWith("%");
      const parsedPrice = new BigNumber(isPercentage ? value.slice(0, -1).trim() : value);
      if (!parsedPrice.isFinite() || parsedPrice.isLessThanOrEqualTo(0)) {
        throw new Error(`Row ${rowIndex + 2}: invalid price for ${rawKey}`);
      }
      const price = parsedPrice.decimalPlaces(2, BigNumber.ROUND_HALF_UP).toNumber();
      if (price <= 0) {
        throw new Error(`Row ${rowIndex + 2}: invalid price for ${rawKey}`);
      }
      destinations.push({ toCode: key, toCodeType, price, isPercentage });
    });

    if (weightFrom == null) throw new Error(`Row ${rowIndex + 2}: missing WEIGHT`);
    if (!destinations.length) throw new Error("The CSV needs at least one country or vendor zone column");
    destinationCount = Math.max(destinationCount, destinations.length);
    destinations.forEach(({ toCode, toCodeType, price, isPercentage }) => {
      rates.push({
        weight_from: weightFrom,
        weight_till: weightTill,
        price_amt: price,
        ...(isPercentage ? { price_type: "percentage" } : {}),
        weight_unit: values.weight_unit,
        price_ccy: values.currency,
        to_code: toCode,
        to_code_type: toCodeType,
        source_sheet: file.name,
      });
    });
  });

  if (!destinationCount) throw new Error("The CSV needs at least one destination column");
  return {
    ...(values.name?.trim() ? { name: values.name.trim() } : {}),
    vendor,
    service,
    delivery_type: values.delivery_type,
    package_type: vendor === "fedex" ? (values.package_type || null) : null,
    currency: values.currency,
    weight_unit: values.weight_unit,
    rates,
  };
}

function parseWeight(value, rowIndex) {
  const openEnded = value.startsWith(">");
  const parts = value.replace(">", "").split("-").map((item) => Number(item.trim()));
  const isInvalidPart = (item, index) => !Number.isFinite(item) || item < 0 || (item === 0 && !(openEnded && index === 0));
  if (!parts.length || parts.length > 2 || parts.some(isInvalidPart)) {
    throw new Error(`Row ${rowIndex + 2}: invalid weight ${value}`);
  }
  if (parts.length === 2 && parts[1] < parts[0]) {
    throw new Error(`Row ${rowIndex + 2}: ending weight must not be below starting weight`);
  }
  return {
    weightFrom: parts[0],
    weightTill: openEnded ? null : (parts[1] ?? parts[0]),
  };
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => resolve(event.target.result);
    reader.onerror = () => reject(new Error("Unable to read CSV"));
    reader.readAsText(file);
  });
}
