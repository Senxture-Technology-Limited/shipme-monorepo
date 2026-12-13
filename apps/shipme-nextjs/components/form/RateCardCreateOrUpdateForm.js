import { Button, Form, Input, Select, Space, Switch, Typography, message } from "antd";
import { useState } from "react";
import rateCardClient from "../../helpers/rate-card-client";
import { RATE_CARD_COLLECTION_TYPE, RULES } from "../../services/constants";
import RateCardExcelImportForm from "./RateCardExcelImportForm";
import RateCardLinkPicker from "./RateCardLinkPicker";

const { Text, Title } = Typography;

export default function RateCardCreateOrUpdateForm({ onSubmit, onStarted, onCancelled, open = true }) {
  const [form] = Form.useForm();
  const isPublic = Form.useWatch("public", form) === true;
  const linkCollectionIds = Form.useWatch("link_collection_ids", form) || [];
  const [isCreatingLinks, setIsCreatingLinks] = useState(false);

  const startImport = async (uploadFileId) => {
    const values = await form.validateFields(["name", "collection_type", "public"]);
    return rateCardClient.startRateCardImport({
      uploadFileId,
      name: values.name.trim(),
      isPublic: values.public === true,
      collectionType: values.collection_type,
    }, "admin");
  };

  const createFromCsv = async (tables) => {
    const values = await form.validateFields(["name", "collection_type", "public"]);
    return rateCardClient.createRateCardGroupFromCsv({
      name: values.name.trim(),
      isPublic: values.public === true,
      collectionType: values.collection_type,
      tables,
      linkCollectionIds: form.getFieldValue("link_collection_ids") || [],
    }, "admin");
  };

  const createFromLinksOnly = async () => {
    try {
      const values = await form.validateFields(["name", "public"]);
      const selectedLinkIds = form.getFieldValue("link_collection_ids") || [];
      if (selectedLinkIds.length < 1) {
        message.error("Select at least one linked rate card, or add a CSV");
        return;
      }
      setIsCreatingLinks(true);
      const resp = await rateCardClient.createRateCardGroupFromCsv({
        name: values.name.trim(),
        isPublic: values.public === true,
        tables: [],
        linkCollectionIds: selectedLinkIds,
      }, "admin");
      if (!resp?.data?.group_id) throw new Error("Created rate card group was not returned");
      message.success("Rate card created");
      form.resetFields();
      onSubmit?.(resp.data);
    } catch (err) {
      if (!err?.errorFields) {
        console.error(err);
        message.error(err?.message || "Unable to create rate card");
      }
    } finally {
      setIsCreatingLinks(false);
    }
  };

  const linkAfterImport = async (job) => {
    const selected = form.getFieldValue("link_collection_ids") || [];
    if (job?.job_id && job?.group_id && selected.length > 0) {
      await rateCardClient.linkRateCardCollections({
        groupId: job.group_id,
        collectionIds: selected,
      }, "admin");
    }
    form.resetFields();
    onSubmit?.(job);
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
          label="Rate card type"
          extra="Applies to new CSV and workbook rate cards. Linked cards keep their own type."
          rules={[RULES.required]}
        >
          <Select placeholder="Select freight or total for new cards">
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

        <Form.Item
          name="link_collection_ids"
          label="Linked rate cards"
          extra="Pick a group, then choose which of its rate cards to link. Those rate cards stay owned by the original group."
          style={{ width: "100%" }}
        >
          <RateCardLinkPicker />
        </Form.Item>
      </Form>

      {linkCollectionIds.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <Button type="primary" loading={isCreatingLinks} onClick={createFromLinksOnly}>
            Create with linked rate cards only
          </Button>
        </div>
      )}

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
        onCompleted={linkAfterImport}
      />
    </div>
  );
}
