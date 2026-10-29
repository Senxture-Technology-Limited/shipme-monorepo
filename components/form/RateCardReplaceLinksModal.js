import { useEffect, useMemo, useState } from "react";
import { Alert, List, message, Modal, Select, Space, Spin, Tag, Typography } from "antd";
import rateCardClient from "../../helpers/rate-card-client";
import { vendorService } from "../../services/vendor.service";

const { Text } = Typography;

export default function RateCardReplaceLinksModal({ open, collection, onClose, onReplaced }) {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const [candidates, setCandidates] = useState([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [targetId, setTargetId] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fromCollectionId = collection?.collection_id;

  useEffect(() => {
    if (!open) return;
    setTargetId(null);
    setPreview(null);
    setPreviewError(null);
    let cancelled = false;
    setLoadingCandidates(true);
    rateCardClient.listLinkableRateCardCollections({}, "admin").then((resp) => {
      if (cancelled) return;
      setCandidates((resp?.data || []).filter((table) => table.collection_id !== fromCollectionId));
    }).catch(() => {
      if (!cancelled) setCandidates([]);
    }).finally(() => {
      if (!cancelled) setLoadingCandidates(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, fromCollectionId]);

  useEffect(() => {
    if (!open || !targetId) return;
    let cancelled = false;
    setPreview(null);
    setPreviewError(null);
    setPreviewLoading(true);
    rateCardClient.replaceRateCardCollectionLinks({
      fromCollectionId,
      toCollectionId: targetId,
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
  }, [open, fromCollectionId, targetId]);

  const fromIdentity = formatTableIdentity(collection, vendorServiceMap);
  const target = candidates.find((table) => table.collection_id === targetId);
  const targetLabel = target ? formatTableLabel(target, vendorServiceMap) : "";
  const isDifferentService = !!target && serviceKey(target) !== serviceKey(collection);

  const options = useMemo(() => {
    const byOwner = new Map();
    candidates.forEach((table) => {
      const ownerName = table.owner_group_name || table.owner_group_id || "Other";
      if (!byOwner.has(ownerName)) byOwner.set(ownerName, []);
      const sameService = serviceKey(table) === serviceKey(collection);
      byOwner.get(ownerName).push({
        value: table.collection_id,
        label: `${formatTableLabel(table, vendorServiceMap)}${sameService ? " · same service" : ""}`,
        sameService,
      });
    });
    return [...byOwner.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([ownerName, groupOptions]) => ({
        label: ownerName,
        options: groupOptions.sort((a, b) => Number(b.sameService) - Number(a.sameService) || a.label.localeCompare(b.label)),
      }));
  }, [candidates, collection, vendorServiceMap]);

  async function submit() {
    if (!preview) return;
    try {
      setSubmitting(true);
      const resp = await rateCardClient.replaceRateCardCollectionLinks({
        fromCollectionId,
        toCollectionId: targetId,
      }, "admin");
      const count = resp?.data?.replaced_group_count || 0;
      if (!count) throw new Error("No links were replaced");
      message.success(`Replaced links in ${count} group${count === 1 ? "" : "s"}`);
      onReplaced?.(resp.data);
    } catch (err) {
      console.error(err);
      message.error(err?.message || "Unable to replace rate card links");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      title="Replace Rate Card Links"
      open={open}
      onCancel={onClose}
      onOk={submit}
      okText={preview ? `Replace in ${preview.replaced_group_count} group${preview.replaced_group_count === 1 ? "" : "s"}` : "Replace"}
      okButtonProps={{ disabled: !preview || previewLoading }}
      confirmLoading={submitting}
      width={720}
      destroyOnClose
    >
      <Space direction="vertical" style={{ width: "100%" }} size={16}>
        <div>
          <Text type="secondary" style={{ display: "block" }}>Current rate card</Text>
          <Text strong>{collection?.name?.trim() || fromIdentity}</Text>
          {collection?.name?.trim() && collection.name.trim() !== fromIdentity && (
            <Text type="secondary" style={{ display: "block", fontSize: 12 }}>{fromIdentity}</Text>
          )}
          <Text type="secondary" style={{ display: "block", fontSize: 12 }}>
            Every group that links this rate card will link the replacement instead. This rate card and its owner group are kept.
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
            placeholder="Select the new rate card"
            options={options}
          />
        </div>
        {isDifferentService && (
          <Alert
            type="warning"
            showIcon
            message="The replacement is a different service"
            description={`${fromIdentity} will be replaced by ${formatTableIdentity(target, vendorServiceMap)}.`}
          />
        )}
        {previewLoading && <Spin />}
        {previewError && <Alert type="error" showIcon message={previewError} />}
        {preview && (
          <>
            <Alert
              type="info"
              showIcon
              message={`${preview.replaced_group_count} group${preview.replaced_group_count === 1 ? "" : "s"} will switch to ${targetLabel}. ${preview.linked_customer_count} customer${preview.linked_customer_count === 1 ? "" : "s"} will be quoted with the new rate card.`}
            />
            <List
              size="small"
              bordered
              dataSource={preview.groups || []}
              renderItem={(group) => (
                <List.Item>
                  <Space style={{ width: "100%", justifyContent: "space-between" }}>
                    <Text>{group.name || group.group_id}</Text>
                    <Space>
                      {group.action === "drop"
                        ? <Tag>Already has new card, old link removed</Tag>
                        : <Tag color="blue">Link replaced</Tag>}
                      <Text type="secondary">
                        {group.customer_count} customer{group.customer_count === 1 ? "" : "s"}
                      </Text>
                    </Space>
                  </Space>
                </List.Item>
              )}
            />
          </>
        )}
      </Space>
    </Modal>
  );
}

function serviceKey(collection) {
  if (!collection) return "";
  return [collection.vendor, collection.vendor_service, collection.delivery_type, collection.package_type || ""]
    .map((value) => `${value || ""}`.trim().toLowerCase())
    .join(";");
}

function formatTableLabel(collection, vendorServiceMap) {
  const identity = formatTableIdentity(collection, vendorServiceMap);
  const name = collection.name?.trim();
  const type = collection.collection_type ? ` · ${String(collection.collection_type).toUpperCase()}` : "";
  return `${name && name !== identity ? `${name} (${identity})` : identity}${type}`;
}

function formatTableIdentity(collection, vendorServiceMap) {
  if (!collection) return "N/A";
  const serviceName = vendorServiceMap?.[`${collection.vendor};${collection.vendor_service}`]
    || collection.vendor_service
    || "N/A";
  const deliveryType = collection.delivery_type?.toUpperCase() || "N/A";
  const packageType = collection.package_type || "General";
  return `${deliveryType} | ${serviceName} (${packageType})`;
}
