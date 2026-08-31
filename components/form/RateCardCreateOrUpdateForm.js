import { Form, Input, Select, Space, Switch, Typography } from "antd";
import rateCardClient from "../../helpers/rate-card-client";
import { RATE_CARD_COLLECTION_TYPE, RULES } from "../../services/constants";
import RateCardExcelImportForm from "./RateCardExcelImportForm";

const { Text, Title } = Typography;

export default function RateCardCreateOrUpdateForm({ onSubmit, onStarted, onCancelled, open = true }) {
  const [form] = Form.useForm();
  const isPublic = Form.useWatch("public", form) === true;

  const startImport = async (uploadFileId) => {
    const values = await form.validateFields();
    return rateCardClient.startRateCardImport({
      uploadFileId,
      name: values.name.trim(),
      isPublic: values.public === true,
      collectionType: values.collection_type,
    }, "admin");
  };

  const createFromCsv = async (tables) => {
    const values = await form.validateFields();
    return rateCardClient.createRateCardGroupFromCsv({
      name: values.name.trim(),
      isPublic: values.public === true,
      collectionType: values.collection_type,
      tables,
    }, "admin");
  };

  return (
    <div style={{ maxWidth: 680 }}>
      <div style={{ marginBottom: 24 }}>
        <Title level={5} style={{ margin: 0 }}>Rate card details</Title>
        <Text type="secondary">
          AI will identify every vendor, service, direction, and package table in the workbook.
        </Text>
      </div>

      <Form
        form={form}
        layout="vertical"
        initialValues={{ public: false }}
        requiredMark="optional"
      >
        <Form.Item
          name="name"
          label="Name"
          rules={[{ required: true, whitespace: true, message: "Enter a rate card name" }]}
        >
          <Input maxLength={255} placeholder="e.g. 2026 General Rate Card" />
        </Form.Item>

        <Form.Item
          name="collection_type"
          label="Collection Type"
          rules={[RULES.required]}
        >
          <Select placeholder="Select how rates are applied">
            {Object.values(RATE_CARD_COLLECTION_TYPE).map((type) => (
              <Select.Option key={type} value={type}>
                {type.toUpperCase()}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item label="Visibility">
          <Space>
            <Form.Item name="public" valuePropName="checked" noStyle>
              <Switch />
            </Form.Item>
            <Text>{isPublic ? "Public" : "Private"}</Text>
          </Space>
        </Form.Item>
      </Form>

      <RateCardExcelImportForm
        open={open}
        validateStart={() => form.validateFields()}
        startJob={startImport}
        createDirect={createFromCsv}
        onStarted={onStarted}
        onCancelled={onCancelled}
        submitLabel="Start Workbook Review"
        resetOnCompleted
        description={
          isPublic
            ? "CSV-only creation is Public immediately. Workbook imports become Public after review and submission."
            : "CSV-only creation is Private immediately. Workbook imports remain Private after review and submission."
        }
        completionMessage="The reviewed rate card was created."
        onCompleted={(job) => {
          form.resetFields();
          onSubmit?.(job);
        }}
      />
    </div>
  );
}
