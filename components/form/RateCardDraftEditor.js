import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Alert, Button, Form, Input, InputNumber, Popconfirm, Select, Space, Table, Tag } from "antd";
import PriceTypeSelect from "../elements/RateCardPriceTypeSelect";
import { RATE_CARD_WILDCARD } from "../../services/constants";
const { Option } = Select;
const COUNTRY_DESTINATION_TYPE = "country_alpha_2";

export default function RateCardDraftEditor({
  draft,
  vendorServiceMap,
  onChange,
  onSave,
  onDelete,
  saving,
  deleting,
  error,
}) {
  const editor = draft._editor;
  const vendorService = `${editor.vendor};${editor.service}`;
  const serviceOptions = { ...vendorServiceMap };
  if (editor.vendor && editor.service && !serviceOptions[vendorService]) {
    serviceOptions[vendorService] = `${editor.vendor} - ${editor.service}`;
  }

  const updateEditor = (changes) => onChange({ ...editor, ...changes });
  const updateRow = (rowKey, changes) => {
    updateEditor({
      rows: editor.rows.map((row) => row.key === rowKey ? { ...row, ...changes } : row),
    });
  };
  const updateDestination = (destinationKey, changes) => {
    updateEditor({
      destinations: editor.destinations.map((destination) => (
        destination.key === destinationKey ? { ...destination, ...changes } : destination
      )),
    });
  };
  const removeDestination = (destinationKey) => {
    updateEditor({
      destinations: editor.destinations.filter((destination) => destination.key !== destinationKey),
      rows: editor.rows.map((row) => ({
        ...row,
        prices: omitKey(row.prices, destinationKey),
        rateMeta: omitKey(row.rateMeta, destinationKey),
      })),
    });
  };

  const columns = [
    {
      title: "Weight From",
      dataIndex: "weight_from",
      key: "weight_from",
      width: 135,
      fixed: "left",
      render: (value, row) => (
        <InputNumber
          min={0}
          value={value}
          placeholder="0.5"
          style={{ width: "100%" }}
          onChange={(nextValue) => updateRow(row.key, { weight_from: nextValue })}
        />
      ),
    },
    {
      title: "Weight Till",
      dataIndex: "weight_till",
      key: "weight_till",
      width: 135,
      fixed: "left",
      render: (value, row) => (
        <InputNumber
          min={0.01}
          value={value}
          placeholder="Open ended"
          style={{ width: "100%" }}
          onChange={(nextValue) => updateRow(row.key, { weight_till: nextValue })}
        />
      ),
    },
    ...editor.destinations.map((destination) => ({
      title: (
        <Space direction="vertical" size={4} style={{ width: "100%" }}>
          <Space size={4}>
            <Select
              size="small"
              value={normalizeDestinationType(destination.type)}
              style={{ width: 92 }}
              onChange={(type) => updateDestination(destination.key, {
                type,
                code: type === COUNTRY_DESTINATION_TYPE
                  ? String(destination.code || "").toUpperCase()
                  : destination.code,
              })}
            >
              <Option value="zone">Zone</Option>
              <Option value={COUNTRY_DESTINATION_TYPE}>Country</Option>
            </Select>
            <Popconfirm
              title="Delete this destination column and all its prices?"
              okText="Delete"
              okButtonProps={{ danger: true }}
              onConfirm={() => removeDestination(destination.key)}
            >
              <Button
                danger
                type="text"
                size="small"
                aria-label={`Delete destination ${destination.code || "column"}`}
                icon={<DeleteOutlined />}
              />
            </Popconfirm>
          </Space>
          <Input
            size="small"
            value={destination.code}
            maxLength={isCountryDestination(destination.type) ? 2 : 30}
            placeholder={isCountryDestination(destination.type) ? `HK or ${RATE_CARD_WILDCARD}` : "1"}
            onChange={(event) => updateDestination(destination.key, {
              code: isCountryDestination(destination.type)
                ? event.target.value.toUpperCase()
                : event.target.value,
            })}
          />
        </Space>
      ),
      dataIndex: destination.key,
      key: destination.key,
      width: 200,
      render: (_, row) => (
        <InputNumber
          min={0}
          value={row.prices[destination.key]}
          placeholder={editor.currency}
          addonAfter={(
            <PriceTypeSelect
              value={row.rateMeta[destination.key]?.price_type}
              currency={editor.currency}
              onChange={(priceType) => updateRow(row.key, {
                rateMeta: {
                  ...row.rateMeta,
                  [destination.key]: { ...(row.rateMeta[destination.key] || {}), price_type: priceType },
                },
              })}
            />
          )}
          style={{ width: "100%" }}
          onChange={(nextValue) => updateRow(row.key, {
            prices: { ...row.prices, [destination.key]: nextValue },
          })}
        />
      ),
    })),
    {
      title: "",
      key: "actions",
      width: 52,
      fixed: "right",
      render: (_, row) => (
        <Button
          danger
          type="text"
          aria-label="Delete weight row"
          icon={<DeleteOutlined />}
          onClick={() => updateEditor({ rows: editor.rows.filter((item) => item.key !== row.key) })}
        />
      ),
    },
  ];

  return (
    <div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

      <Form layout="vertical" requiredMark="optional">
        <Form.Item label="Name">
          <Input
            value={editor.name}
            maxLength={255}
            placeholder={formatDraftIdentity({ _editor: editor }, vendorServiceMap)}
            onChange={(event) => updateEditor({ name: event.target.value })}
          />
        </Form.Item>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0 16px" }}>
          <Form.Item label="Vendor Service" required style={{ gridColumn: "span 2" }}>
            <Select
              value={vendorService}
              showSearch
              optionFilterProp="children"
              dropdownMatchSelectWidth={false}
              dropdownStyle={{ minWidth: 380, maxWidth: 520 }}
              onChange={(value) => {
                const [vendor, service] = value.split(";");
                updateEditor({
                  vendor,
                  service,
                  package_type: vendor === "fedex" ? editor.package_type : null,
                });
              }}
            >
              {Object.entries(serviceOptions).map(([value, label]) => (
                <Option key={value} value={value} title={label}>{label}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="Direction" required>
            <Select value={editor.delivery_type} onChange={(delivery_type) => updateEditor({ delivery_type })}>
              <Option value="import">IMPORT</Option>
              <Option value="export">EXPORT</Option>
              <Option value={RATE_CARD_WILDCARD}>ANY (*)</Option>
            </Select>
          </Form.Item>
          <Form.Item label="Package Type">
            <Select
              value={editor.package_type || ""}
              disabled={editor.vendor !== "fedex"}
              onChange={(package_type) => updateEditor({ package_type: package_type || null })}
            >
              <Option value="">General</Option>
              <Option value="FEDEX_ENVELOPE">FedEx Envelope</Option>
              <Option value="FEDEX_PAK">FedEx Pak</Option>
            </Select>
          </Form.Item>
          <Form.Item label="Currency" required>
            <Input
              value={editor.currency}
              maxLength={3}
              onChange={(event) => updateEditor({ currency: event.target.value.toUpperCase() })}
            />
          </Form.Item>
          <Form.Item label="Weight Unit" required>
            <Select value={editor.weight_unit} onChange={(weight_unit) => updateEditor({ weight_unit })}>
              <Option value="KGS">KGS</Option>
              <Option value="LBS">LBS</Option>
            </Select>
          </Form.Item>
        </div>
      </Form>

      <Table
        size="small"
        bordered
        pagination={false}
        rowKey="key"
        columns={columns}
        dataSource={editor.rows}
        scroll={{ x: Math.max(520, 322 + editor.destinations.length * 160) }}
      />

      <Space style={{ width: "100%", justifyContent: "space-between", marginTop: 12 }} wrap>
        <Space wrap>
          <Button
            icon={<PlusOutlined />}
            onClick={() => updateEditor({
              rows: [
                ...editor.rows,
                {
                  key: `new-${Date.now()}-${editor.rows.length}`,
                  weight_from: null,
                  weight_till: null,
                  prices: {},
                  rateMeta: {},
                },
              ],
            })}
          >
            Add Weight Row
          </Button>
          <Button
            icon={<PlusOutlined />}
            onClick={() => updateEditor({
              destinations: [
                ...editor.destinations,
                {
                  key: `destination-${Date.now()}-${editor.destinations.length}`,
                  code: "",
                  type: "zone",
                },
              ],
            })}
          >
            Add Destination Column
          </Button>
        </Space>
        <Space>
          <Tag color={draft._dirty ? "gold" : "default"}>
            {draft._dirty ? "Unsaved changes" : "Saved"}
          </Tag>
          <Popconfirm
            title="Remove this draft rate card?"
            okText="Remove"
            okButtonProps={{ danger: true }}
            onConfirm={onDelete}
          >
            <Button danger loading={deleting}>Remove Card</Button>
          </Popconfirm>
          <Button type="primary" loading={saving} disabled={!draft._dirty} onClick={onSave}>
            Save Card
          </Button>
        </Space>
      </Space>
    </div>
  );
}

export function normalizeDraft(draft) {
  const table = draft?.table || {};
  const destinations = [];
  const destinationMap = {};
  const rows = [];
  const rowMap = {};

  (table.rates || []).forEach((rate) => {
    const destinationType = normalizeDestinationType(rate.to_code_type);
    const destinationKey = `${destinationType}:${rate.to_code}`;
    if (!destinationMap[destinationKey]) {
      destinationMap[destinationKey] = {
        key: destinationKey,
        code: rate.to_code,
        type: destinationType,
      };
      destinations.push(destinationMap[destinationKey]);
    }

    const rangeKey = `${rate.weight_from}:${rate.weight_till == null ? "" : rate.weight_till}`;
    let row = rowMap[rangeKey];
    if (!row) {
      row = {
        key: `row-${rows.length}`,
        weight_from: rate.weight_from,
        weight_till: rate.weight_till,
        prices: {},
        rateMeta: {},
      };
      rowMap[rangeKey] = row;
      rows.push(row);
    }
    row.prices[destinationKey] = rate.price_amt;
    row.rateMeta[destinationKey] = {
      source_sheet: rate.source_sheet,
      source_cell: rate.source_cell,
      price_type: rate.price_type,
    };
  });

  return {
    ...draft,
    _dirty: false,
    _error: "",
    _editor: {
      name: table.name || "",
      vendor: table.vendor || "",
      service: table.service || "",
      delivery_type: table.delivery_type || "",
      package_type: table.package_type || null,
      currency: table.currency || "HKD",
      weight_unit: table.weight_unit || "KGS",
      destinations,
      rows,
    },
  };
}

export function serializeDraft(draft) {
  const editor = draft._editor;
  const rates = [];

  editor.rows.forEach((row) => {
    editor.destinations.forEach((destination) => {
      const price = row.prices[destination.key];
      if (price == null || price === "") return;
      const meta = row.rateMeta[destination.key] || {};
      const destinationType = normalizeDestinationType(destination.type);
      rates.push({
        weight_from: Number(row.weight_from),
        weight_till: row.weight_till == null || row.weight_till === "" ? null : Number(row.weight_till),
        price_amt: Number(price),
        ...(meta.price_type === "percentage" ? { price_type: "percentage" } : {}),
        weight_unit: editor.weight_unit,
        price_ccy: editor.currency,
        to_code: destinationType === COUNTRY_DESTINATION_TYPE
          ? String(destination.code || "").trim().toUpperCase()
          : String(destination.code || "").trim(),
        to_code_type: destinationType,
        ...(meta.source_sheet ? { source_sheet: meta.source_sheet } : {}),
        ...(meta.source_cell ? { source_cell: meta.source_cell } : {}),
      });
    });
  });

  const name = (editor.name || "").trim()
  return {
    ...(name ? { name } : {}),
    vendor: editor.vendor.trim(),
    service: editor.service.trim(),
    delivery_type: editor.delivery_type,
    package_type: editor.package_type?.trim() || null,
    currency: editor.currency.trim().toUpperCase(),
    weight_unit: editor.weight_unit,
    rates,
  };
}

export function validateDraft(draft) {
  const editor = draft._editor;
  if (!editor.vendor || !editor.service) return "Select a vendor service";
  if (!["import", "export", RATE_CARD_WILDCARD].includes(editor.delivery_type)) return "Select a direction";
  if (!/^[A-Z]{3}$/.test(editor.currency || "")) return "Currency must be a three-letter code";
  if (!editor.weight_unit) return "Select a weight unit";
  if (!editor.destinations.length) return "The rate card needs at least one destination column";
  if (!editor.rows.length) return "The rate card needs at least one weight row";

  const destinationKeys = new Set();
  for (let index = 0; index < editor.destinations.length; index += 1) {
    const destination = editor.destinations[index];
    const code = String(destination.code || "").trim();
    const destinationType = normalizeDestinationType(destination.type);
    if (!["zone", COUNTRY_DESTINATION_TYPE].includes(destinationType)) {
      return `Destination ${index + 1}: select Zone or Country`;
    }
    if (!code) return `Destination ${index + 1}: enter a code`;
    if (destinationType === COUNTRY_DESTINATION_TYPE && code !== RATE_CARD_WILDCARD && !/^[A-Z]{2}$/.test(code.toUpperCase())) {
      return `Destination ${index + 1}: country code must contain two letters or ${RATE_CARD_WILDCARD}`;
    }
    const destinationKey = `${destinationType}:${destinationType === COUNTRY_DESTINATION_TYPE ? code.toUpperCase() : code}`;
    if (destinationKeys.has(destinationKey)) {
      return `Destination ${index + 1}: ${destinationType} ${code} is duplicated`;
    }
    const hasPrice = editor.rows.some((row) => (
      row.prices[destination.key] != null && row.prices[destination.key] !== ""
    ));
    if (!hasPrice) return `Destination ${index + 1}: enter at least one price`;
    destinationKeys.add(destinationKey);
  }

  for (let index = 0; index < editor.rows.length; index += 1) {
    const row = editor.rows[index];
    const weightFrom = Number(row.weight_from);
    const weightTill = row.weight_till == null || row.weight_till === "" ? null : Number(row.weight_till);
    if (row.weight_from == null || row.weight_from === "" || !Number.isFinite(weightFrom) || weightFrom < 0) {
      return `Row ${index + 1}: enter a valid starting weight`;
    }
    if (weightTill != null && (!Number.isFinite(weightTill) || weightTill < weightFrom)) {
      return `Row ${index + 1}: ending weight must not be below starting weight`;
    }
    const prices = Object.values(row.prices).filter((price) => price != null && price !== "");
    if (!prices.length) return `Row ${index + 1}: enter at least one destination price`;
    if (prices.some((price) => !Number.isFinite(Number(price)) || Number(price) <= 0)) {
      return `Row ${index + 1}: prices must be greater than zero`;
    }
  }

  return "";
}

export function formatDraftIdentity(draft, vendorServiceMap) {
  const editor = draft._editor;
  const service = vendorServiceMap?.[`${editor.vendor};${editor.service}`]
    || `${editor.vendor}-${editor.service}`;
  return `${editor.delivery_type?.toUpperCase() || "DIRECTION"} | ${service} (${editor.package_type || "General"})`;
}

export function formatDraftTitle(draft, vendorServiceMap) {
  const name = draft._editor?.name?.trim()
  return name || formatDraftIdentity(draft, vendorServiceMap)
}

export function normalizeDestinationType(type) {
  return type === "country" ? COUNTRY_DESTINATION_TYPE : type;
}

function isCountryDestination(type) {
  return normalizeDestinationType(type) === COUNTRY_DESTINATION_TYPE;
}

function omitKey(object, key) {
  return Object.fromEntries(Object.entries(object || {}).filter(([entryKey]) => entryKey !== key));
}
