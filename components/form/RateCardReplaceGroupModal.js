import { useEffect, useMemo, useState } from "react";
import { Alert, List, message, Modal, Select, Space, Spin, Tag, Typography } from "antd";
import rateCardClient from "../../helpers/rate-card-client";
import { vendorService } from "../../services/vendor.service";

const { Text } = Typography;

export default function RateCardReplaceGroupModal({ open, group, onClose, onReplaced }) {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const [candidates, setCandidates] = useState([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [targetId, setTargetId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fromGroupId = group?.rate_card_group_id || group?.group_id;

  useEffect(() => {
    if (!open) return;
    setTargetId(null);
    setPreview(null);
    setPreviewError(null);
    let cancelled = false;
    setLoadingCandidates(true);
    rateCardClient.listAssignableRateCardGroups("admin").then((resp) => {
      if (cancelled) return;
      setCandidates((resp?.data || []).filter((item) => {
        const id = item.rate_card_group_id || item.group_id;
        return id && id !== fromGroupId && item.is_draft !== true;
      }));
    }).catch(() => {
      if (!cancelled) setCandidates([]);
    }).finally(() => {
      if (!cancelled) setLoadingCandidates(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, fromGroupId]);

  useEffect(() => {
    if (!open || !targetId) return;
    let cancelled = false;
    setPreview(null);
    setPreviewError(null);
    setPreviewLoading(true);
    rateCardClient.replaceRateCardGroup({
      fromGroupId,
      toGroupId: targetId,
      dryRun: true,
    }, "admin").then((resp) => {
      if (!cancelled) setPreview(resp?.data || null);
    }).catch((err) => {
      if (!cancelled) setPreviewError(err?.message || "Unable to preview replacement");
    }).finally(() => {
      if (!cancelled) setPreviewLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, fromGroupId, targetId]);

  const target = candidates.find((item) => (item.rate_card_group_id || item.group_id) === targetId);
  const fromName = group?.name?.trim() || fromGroupId || "this group";
  const targetName = target?.name?.trim() || targetId || "replacement";

  const options = useMemo(() => (
    candidates
      .map((item) => {
        const id = item.rate_card_group_id || item.group_id;
        const ownedCount = (item.rate_card_collection_list || []).filter((table) => (
          `${table.membership || ""}`.toLowerCase() !== "linked"
        )).length;
        return {
          value: id,
          label: `${item.name?.trim() || id} · ${ownedCount} owned card${ownedCount === 1 ? "" : "s"}`,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label))
  ), [candidates]);

  async function submit() {
    if (!preview) return;
    try {
      setSubmitting(true);
      const resp = await rateCardClient.replaceRateCardGroup({
        fromGroupId,
        toGroupId: targetId,
      }, "admin");
      const customerCount = resp?.data?.linked_customer_count || 0;
      const groupCount = resp?.data?.replaced_group_count || 0;
      message.success(
        `Replaced with ${targetName}. Updated ${groupCount} linked group${groupCount === 1 ? "" : "s"} and ${customerCount} customer${customerCount === 1 ? "" : "s"}.`,
      );
      onReplaced?.(resp.data);
    } catch (err) {
      console.error(err);
      message.error(err?.message || "Unable to replace rate card group");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Replace Rate Card Group"
      open={open}
      onCancel={onClose}
      onOk={submit}
      okText={preview ? "Replace Group" : "Replace"}
      okButtonProps={{ disabled: !preview || previewLoading }}
      confirmLoading={submitting}
      width={720}
      destroyOnClose
    >
      <Space direction="vertical" style={{ width: "100%" }} size={16}>
        <div>
          <Text type="secondary" style={{ display: "block" }}>Current group</Text>
          <Text strong>{fromName}</Text>
          <Text type="secondary" style={{ display: "block", fontSize: 12 }}>
            Other groups that link this group&apos;s owned cards will switch to matching cards in the replacement. Customers assigned to this group move to the replacement. This group and its cards are kept.
          </Text>
        </div>
        <div>
          <Text type="secondary" style={{ display: "block", marginBottom: 4 }}>Replace with</Text>
          <Select
            showSearch
            optionFilterProp="label"
            loading={loadingCandidates}
            disabled={submitting}
            style={{ width: "100%" }}
            value={targetId}
            onChange={setTargetId}
            placeholder="Select the replacement group"
            options={options}
          />
        </div>
        {previewLoading && <Spin />}
        {previewError && <Alert type="error" showIcon message={previewError} />}
        {preview && (
          <>
            <Alert
              type="info"
              showIcon
              message={`${preview.mapping?.length || 0} owned card${(preview.mapping?.length || 0) === 1 ? "" : "s"} matched. ${preview.replaced_group_count} linked group${preview.replaced_group_count === 1 ? "" : "s"} and ${preview.linked_customer_count} customer${preview.linked_customer_count === 1 ? "" : "s"} will use ${targetName}.`}
            />
            {preview.owner_group?.customer_count > 0 && (
              <Alert
                type="warning"
                showIcon
                message={`${preview.owner_group.customer_count} customer${preview.owner_group.customer_count === 1 ? "" : "s"} assigned to ${fromName} will move to ${targetName}.`}
              />
            )}
            {(preview.groups || []).length > 0 && (
              <List
                size="small"
                bordered
                header={<Text type="secondary">Linked groups</Text>}
                dataSource={preview.groups || []}
                renderItem={(item) => (
                  <List.Item>
                    <Space style={{ width: "100%", justifyContent: "space-between" }}>
                      <Text>{item.name || item.group_id}</Text>
                      <Space>
                        {item.action === "drop"
                          ? <Tag>Already has replacements, old links removed</Tag>
                          : <Tag color="blue">Links replaced</Tag>}
                        <Text type="secondary">
                          {item.customer_count} customer{item.customer_count === 1 ? "" : "s"}
                        </Text>
                      </Space>
                    </Space>
                  </List.Item>
                )}
              />
            )}
            {(preview.mapping || []).length > 0 && (
              <List
                size="small"
                bordered
                header={<Text type="secondary">Card mapping</Text>}
                dataSource={preview.mapping || []}
                renderItem={(item) => (
                  <List.Item>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {formatMappedCard(group, item.from_collection_id, vendorServiceMap)}
                      {" → "}
                      {formatMappedCard(target, item.to_collection_id, vendorServiceMap)}
                    </Text>
                  </List.Item>
                )}
              />
            )}
          </>
        )}
      </Space>
    </Modal>
  );
}

function formatMappedCard(group, collectionId, vendorServiceMap) {
  const table = (group?.rate_card_collection_list || []).find((item) => item.collection_id === collectionId);
  if (!table) return collectionId;
  const serviceName = vendorServiceMap?.[`${table.vendor};${table.vendor_service}`]
    || table.vendor_service
    || "N/A";
  const deliveryType = table.delivery_type?.toUpperCase() || "N/A";
  const packageType = table.package_type || "General";
  const name = table.name?.trim();
  const identity = `${deliveryType} | ${serviceName} (${packageType})`;
  return name && name !== identity ? `${name} (${identity})` : identity;
}
