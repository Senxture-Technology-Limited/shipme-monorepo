import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { Alert, Button, DatePicker, Drawer, Form, Input, message, Modal, Popconfirm, Select, Space, Table, Tag, Typography, Upload } from "antd";
import { DownloadOutlined, UploadOutlined } from "@ant-design/icons";
import { pssService } from "../../services/pss.service";
import { vendorService } from "../../services/vendor.service";
import { buildPssCsv, downloadCsv, parsePssCsv, pssCsvFileName } from "../../utils/pss-csv";

const { Option } = Select;
const { Text, Title } = Typography;

// Must match PSS_TIMEZONE in shipme-strapi: versions take effect at 00:00 in this zone.
const PSS_TIMEZONE = "Asia/Singapore";
const LEGACY_EFFECTIVE_AT = "1970-01-01";
const STATUS_COLOR = { active: "green", scheduled: "blue", inactive: "default", cancelled: "red" };
const MAX_SHOWN_ISSUES = 50;

function pssToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: PSS_TIMEZONE }).format(new Date());
}

function toTuple(vendorServiceValue, deliveryType) {
  const [vendor, service] = (vendorServiceValue || "").split(";");
  return { vendor, service, delivery_type: deliveryType };
}

function Pss() {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const serviceLabel = (record) => vendorServiceMap[`${record.vendor};${record.service}`] || `${record.vendor} ${record.service}`;

  const [filter, setFilter] = useState({ vendor_service: undefined, delivery_type: undefined });
  const [versionList, setVersionList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const refresh = async (nextFilter = filter) => {
    setLoading(true);
    const resp = await pssService.listVersions(toTuple(nextFilter.vendor_service, nextFilter.delivery_type));
    setVersionList(resp?.data || []);
    setLoading(false);
  };

  useEffect(() => { refresh() }, []);

  const changeFilter = (changed) => {
    const nextFilter = { ...filter, ...changed };
    setFilter(nextFilter);
    refresh(nextFilter);
  };

  const downloadTemplate = async () => {
    const tuple = toTuple(filter.vendor_service, filter.delivery_type);
    const resp = await pssService.getTemplate(tuple);
    if (!resp?.data) return;
    const { rows, base_version } = resp.data;
    const suffix = base_version ? `from_v${base_version.version}` : "blank";
    downloadCsv(buildPssCsv(rows), pssCsvFileName(tuple, suffix));
    if (!base_version) message.info("No version is in effect yet; fill in the PSS of each country. Blank countries are saved as 0.");
  };

  const viewVersion = async (record) => {
    const resp = await pssService.getVersion(record.id);
    if (resp?.data) setViewing(resp.data);
  };

  const downloadVersion = async (record) => {
    const resp = await pssService.getVersion(record.id);
    if (!resp?.data) return;
    downloadCsv(buildPssCsv(resp.data.rows), pssCsvFileName(record, `v${record.version}`));
  };

  const cancelVersion = async (record) => {
    const resp = await pssService.cancelVersion(record.id);
    if (!resp?.data) return;
    message.success(`Version ${record.version} cancelled`);
    refresh();
  };

  const columns = [
    { key: "service", title: "Service", render: (_, record) => serviceLabel(record) },
    { key: "delivery_type", title: "Direction", dataIndex: "delivery_type", render: (value) => value?.toUpperCase() },
    { key: "version", title: "Version", dataIndex: "version", render: (value) => `v${value}` },
    {
      key: "effective_at", title: "Effective From", dataIndex: "effective_at",
      render: (value) => value === LEGACY_EFFECTIVE_AT ? <Text type="secondary">Before versioning</Text> : value,
    },
    { key: "status", title: "Status", dataIndex: "status", render: (value) => <Tag color={STATUS_COLOR[value]}>{value?.toUpperCase()}</Tag> },
    { key: "country_count", title: "Countries", dataIndex: "country_count" },
    {
      key: "uploaded", title: "Uploaded",
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Text>{record.uploaded_by || "-"}</Text>
          {record.created_at && <Text type="secondary">{dayjs(record.created_at).format("YYYY-MM-DD HH:mm")}</Text>}
        </Space>
      ),
    },
    {
      key: "remarks", title: "Remarks", dataIndex: "remarks",
      render: (value, record) => (
        <Space direction="vertical" size={0}>
          {value && <Text>{value}</Text>}
          {record.cancelled_at && <Text type="secondary">Cancelled by {record.cancelled_by || "-"} on {dayjs(record.cancelled_at).format("YYYY-MM-DD HH:mm")}</Text>}
        </Space>
      ),
    },
    {
      key: "action", title: "",
      render: (_, record) => (
        <Space>
          <Button size="small" onClick={() => viewVersion(record)}>View</Button>
          <Button size="small" icon={<DownloadOutlined />} onClick={() => downloadVersion(record)} />
          {record.status === "scheduled" && (
            <Popconfirm
              title={`Cancel version ${record.version}?`}
              description="It will never take effect. You can upload a new version afterwards."
              okText="Cancel version"
              cancelText="Keep"
              onConfirm={() => cancelVersion(record)}
            >
              <Button size="small" danger>Cancel</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"PSS"}
      >
        <div className="row">
          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                <Title level={4}>PSS (Peak Season Surcharge)</Title>
                <Text type="secondary">
                  Each vendor service and direction has its own PSS sheet with every country. A new version takes effect at 00:00 (UTC+8) on its effective date; orders use the version in effect when they were created, and invoices the one in effect on the ship date.
                </Text>

                <Space wrap style={{ margin: "16px 0", width: "100%", justifyContent: "space-between" }}>
                  <Space wrap>
                    <Select
                      allowClear showSearch optionFilterProp="children"
                      placeholder="All vendor services" style={{ width: 300 }}
                      value={filter.vendor_service}
                      onChange={(value) => changeFilter({ vendor_service: value })}
                    >
                      {Object.entries(vendorServiceMap).map(([value, label]) => <Option key={value} value={value}>{label}</Option>)}
                    </Select>
                    <Select
                      allowClear placeholder="All directions" style={{ width: 160 }}
                      value={filter.delivery_type}
                      onChange={(value) => changeFilter({ delivery_type: value })}
                    >
                      <Option value="export">EXPORT</Option>
                      <Option value="import">IMPORT</Option>
                    </Select>
                  </Space>
                  <Space wrap>
                    <Button
                      icon={<DownloadOutlined />}
                      disabled={!filter.vendor_service || !filter.delivery_type}
                      title={!filter.vendor_service || !filter.delivery_type ? "Select a vendor service and direction" : undefined}
                      onClick={downloadTemplate}
                    >
                      Download Template
                    </Button>
                    <Button type="primary" icon={<UploadOutlined />} onClick={() => setUploadOpen(true)}>
                      Upload New Version
                    </Button>
                  </Space>
                </Space>

                <Table
                  rowKey="id"
                  loading={loading}
                  dataSource={versionList}
                  columns={columns}
                  pagination={{ pageSize: 30 }}
                  scroll={{ x: 1000 }}
                />
              </div>
            </div>
          </div>
        </div>

        <Drawer
          title={viewing && `${serviceLabel(viewing.version)} (${viewing.version.delivery_type.toUpperCase()}) v${viewing.version.version}`}
          open={!!viewing}
          width={560}
          onClose={() => setViewing(null)}
          extra={viewing && (
            <Button icon={<DownloadOutlined />} onClick={() => downloadVersion(viewing.version)}>CSV</Button>
          )}
        >
          {viewing && (
            <Table
              rowKey="country_alpha_2"
              size="small"
              dataSource={viewing.rows}
              pagination={false}
              columns={[
                { key: "country_alpha_2", title: "Country", dataIndex: "country_alpha_2" },
                { key: "country_name", title: "Name", dataIndex: "country_name" },
                { key: "pss", title: "PSS / kg", dataIndex: "pss" },
              ]}
            />
          )}
        </Drawer>

        <PssUploadModal
          open={uploadOpen}
          initialValues={filter}
          vendorServiceMap={vendorServiceMap}
          onClose={() => setUploadOpen(false)}
          onCreated={(version) => {
            setUploadOpen(false);
            changeFilter({ vendor_service: `${version.vendor};${version.service}`, delivery_type: version.delivery_type });
          }}
        />
      </LayoutAdmin>
    </>
  );
}

function PssUploadModal({ open, initialValues, vendorServiceMap, onClose, onCreated }) {
  const [form] = Form.useForm();
  const [preview, setPreview] = useState(null);
  const [checking, setChecking] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => { if (open) setPreview(null) }, [open]);

  const buildReq = async () => {
    const values = await form.validateFields();
    const file = values.csv?.[0]?.originFileObj || values.csv?.[0];
    const rows = parsePssCsv(await file.text());
    return {
      ...toTuple(values.vendor_service, values.delivery_type),
      effective_at: values.effective_at.format("YYYY-MM-DD"),
      remarks: values.remarks?.trim() || null,
      rows,
    };
  };

  const check = async () => {
    setChecking(true);
    try {
      const req = await buildReq();
      const resp = await pssService.previewVersion(req);
      if (resp?.data) setPreview({ req, result: resp.data });
    } catch (err) {
      if (err?.message) setPreview({ req: null, result: { issues: [err.message] } });
    } finally {
      setChecking(false);
    }
  };

  const create = async () => {
    setCreating(true);
    const resp = await pssService.createVersion(preview.req);
    setCreating(false);
    if (!resp?.data) return;
    const version = resp.data;
    message.success(version.status === "active"
      ? `Version ${version.version} is now in effect`
      : `Version ${version.version} scheduled for ${version.effective_at}`);
    onCreated(version);
  };

  const result = preview?.result;
  const isValid = result && result.issues.length === 0;

  return (
    <Modal
      title="Upload New PSS Version"
      open={open}
      width={720}
      destroyOnClose
      onCancel={onClose}
      footer={(
        <Space>
          <Button onClick={onClose}>Close</Button>
          <Button onClick={check} loading={checking}>Check File</Button>
          <Button type="primary" disabled={!isValid} loading={creating} onClick={create}>Create Version</Button>
        </Space>
      )}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark="optional"
        preserve={false}
        initialValues={{ vendor_service: initialValues.vendor_service, delivery_type: initialValues.delivery_type }}
        onValuesChange={() => setPreview(null)}
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "0 16px" }}>
          <Form.Item name="vendor_service" label="Vendor Service" rules={[{ required: true, message: "Select a vendor service" }]}>
            <Select showSearch optionFilterProp="children" placeholder="Select vendor service">
              {Object.entries(vendorServiceMap).map(([value, label]) => <Option key={value} value={value}>{label}</Option>)}
            </Select>
          </Form.Item>
          <Form.Item name="delivery_type" label="Direction" rules={[{ required: true, message: "Select a direction" }]}>
            <Select placeholder="Select direction">
              <Option value="export">EXPORT</Option>
              <Option value="import">IMPORT</Option>
            </Select>
          </Form.Item>
          <Form.Item
            name="effective_at"
            label="Effective From (00:00 UTC+8)"
            rules={[{ required: true, message: "Select the effective date" }]}
          >
            <DatePicker style={{ width: "100%" }} disabledDate={(day) => day && day.format("YYYY-MM-DD") < pssToday()} />
          </Form.Item>
        </div>
        <Form.Item name="remarks" label="Remarks">
          <Input.TextArea rows={2} maxLength={1000} placeholder="e.g. UPS peak season Dec 2026" />
        </Form.Item>
        <Form.Item
          name="csv"
          label="CSV (country_alpha_2, country_name, pss)"
          valuePropName="fileList"
          getValueFromEvent={(event) => Array.isArray(event) ? event : event?.fileList}
          rules={[{ required: true, message: "Select a CSV file" }]}
          extra="Download the template for the vendor service and direction, edit the pss column, and upload it. Missing or blank countries are saved as 0 (no surcharge)."
        >
          <Upload accept=".csv,text/csv" maxCount={1} beforeUpload={() => false}>
            <Button icon={<UploadOutlined />}>Select CSV</Button>
          </Upload>
        </Form.Item>
      </Form>

      {result && !isValid && (
        <Alert
          type="error"
          showIcon
          message={`The file can't be uploaded (${result.issues.length} ${result.issues.length === 1 ? "problem" : "problems"})`}
          description={(
            <ul style={{ margin: 0, paddingLeft: 16, maxHeight: 240, overflowY: "auto" }}>
              {result.issues.slice(0, MAX_SHOWN_ISSUES).map((issue) => <li key={issue}>{issue}</li>)}
              {result.issues.length > MAX_SHOWN_ISSUES && <li>...and {result.issues.length - MAX_SHOWN_ISSUES} more</li>}
            </ul>
          )}
        />
      )}

      {isValid && (
        <>
          <Alert
            type={result.change_list.length ? "success" : "warning"}
            showIcon
            style={{ marginBottom: 12 }}
            message={result.base_version
              ? `${result.country_count} countries, ${result.change_list.length} changed from version ${result.base_version.version} (in effect today)`
              : `${result.country_count} countries; no version is in effect yet`}
            description={result.effective_at === pssToday()
              ? "Takes effect immediately for new orders."
              : `Takes effect on ${result.effective_at} at 00:00 (UTC+8).`}
          />
          {result.defaulted_list?.length > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 12 }}
              message={`${result.defaulted_list.length} ${result.defaulted_list.length === 1 ? "country has" : "countries have"} no PSS in the file and will be saved as 0`}
              description={(
                <div style={{ maxHeight: 120, overflowY: "auto" }}>
                  {result.defaulted_list.map((row) => `${row.country_alpha_2} ${row.country_name}`).join(", ")}
                </div>
              )}
            />
          )}
          {result.base_version && result.change_list.length > 0 && (
            <Table
              rowKey="country_alpha_2"
              size="small"
              dataSource={result.change_list}
              pagination={{ pageSize: 10, hideOnSinglePage: true }}
              columns={[
                { key: "country", title: "Country", render: (_, row) => `${row.country_alpha_2} ${row.country_name}` },
                { key: "from", title: "Current", dataIndex: "from", render: (value) => value ?? "-" },
                { key: "to", title: "New", dataIndex: "to" },
              ]}
            />
          )}
        </>
      )}
    </Modal>
  );
}

export default Pss;
