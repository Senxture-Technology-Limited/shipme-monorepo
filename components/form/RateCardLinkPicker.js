import { useEffect, useMemo, useState } from "react";
import { Checkbox, Select, Typography } from "antd";
import rateCardClient from "../../helpers/rate-card-client";
import { vendorService } from "../../services/vendor.service";

const { Text } = Typography;

export default function RateCardLinkPicker({ groupId, value, onChange, disabled }) {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const selectedIds = value || [];
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    rateCardClient.listLinkableRateCardCollections({
      groupId,
    }, "admin").then((resp) => {
      if (cancelled) return;
      setTables(resp?.data || []);
    }).catch(() => {
      if (!cancelled) setTables([]);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  const groups = useMemo(() => {
    const seen = new Map();
    tables.forEach((table) => {
      if (!table.owner_group_id || seen.has(table.owner_group_id)) return;
      seen.set(table.owner_group_id, {
        value: table.owner_group_id,
        label: table.owner_group_name || table.owner_group_id,
      });
    });
    return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [tables]);

  useEffect(() => {
    if (selectedGroupId && groups.some((group) => group.value === selectedGroupId)) return;
    const selectedOwner = tables.find((table) => selectedIds.includes(table.collection_id))?.owner_group_id;
    if (selectedOwner && groups.some((group) => group.value === selectedOwner)) {
      setSelectedGroupId(selectedOwner);
      return;
    }
    setSelectedGroupId(null);
  }, [groups, selectedGroupId, tables, selectedIds]);

  const groupTables = tables.filter((table) => table.owner_group_id === selectedGroupId);
  const linkableIds = groupTables
    .filter((table) => table.linkable !== false)
    .map((table) => table.collection_id);
  const selectedInGroup = selectedIds.filter((id) => linkableIds.includes(id));
  const allSelected = linkableIds.length > 0 && selectedInGroup.length === linkableIds.length;
  const someSelected = selectedInGroup.length > 0 && !allSelected;

  const selectGroup = (nextGroupId) => {
    setSelectedGroupId(nextGroupId);
    const nextLinkableIds = tables
      .filter((table) => table.owner_group_id === nextGroupId && table.linkable !== false)
      .map((table) => table.collection_id);
    onChange?.(nextLinkableIds);
  };

  const toggleAll = (checked) => {
    onChange?.(checked ? linkableIds : []);
  };

  const toggleTable = (collectionId, checked) => {
    if (checked) {
      onChange?.([...new Set([...selectedIds, collectionId])]);
      return;
    }
    onChange?.(selectedIds.filter((id) => id !== collectionId));
  };

  return (
    <div style={{ width: "100%" }}>
      <Select
        showSearch
        allowClear
        optionFilterProp="label"
        loading={loading}
        disabled={disabled}
        style={{ width: "100%" }}
        dropdownMatchSelectWidth
        value={selectedGroupId}
        onChange={(nextGroupId) => {
          if (!nextGroupId) {
            setSelectedGroupId(null);
            onChange?.([]);
            return;
          }
          selectGroup(nextGroupId);
        }}
        placeholder="Select a group"
        options={groups}
      />
      {selectedGroupId && (
        <div style={{
          marginTop: 12,
          border: "1px solid #f0f0f0",
          borderRadius: 8,
          padding: 12,
          background: "#fff",
        }}>
          <Checkbox
            checked={allSelected}
            indeterminate={someSelected}
            disabled={disabled || linkableIds.length === 0}
            onChange={(event) => toggleAll(event.target.checked)}
          >
            Select all
          </Checkbox>
          <div style={{ marginTop: 8 }}>
            {groupTables.length === 0 ? (
              <Text type="secondary">This group has no rate cards to link.</Text>
            ) : groupTables.map((table) => {
              const identity = formatTableIdentity(table, vendorServiceMap);
              const name = table.name?.trim();
              const linkable = table.linkable !== false;
              return (
                <div key={table.collection_id} style={{ padding: "8px 0", borderTop: "1px solid #f5f5f5" }}>
                  <Checkbox
                    checked={selectedIds.includes(table.collection_id)}
                    disabled={disabled || !linkable}
                    onChange={(event) => toggleTable(table.collection_id, event.target.checked)}
                    style={{ alignItems: "flex-start", width: "100%" }}
                  >
                    <div>
                      <div>
                        {name && name !== identity ? name : identity}
                        {table.collection_type ? ` · ${String(table.collection_type).toUpperCase()}` : ""}
                      </div>
                      {name && name !== identity && (
                        <Text type="secondary" style={{ fontSize: 12, display: "block" }}>{identity}</Text>
                      )}
                      {!linkable && (
                        <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                          {blockedReasonLabel(table.blocked_reason)}
                        </Text>
                      )}
                    </div>
                  </Checkbox>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function formatTableIdentity(collection, vendorServiceMap) {
  const serviceName = vendorServiceMap?.[`${collection.vendor};${collection.vendor_service}`]
    || collection.vendor_service
    || "N/A";
  const deliveryType = collection.delivery_type?.toUpperCase() || "N/A";
  const packageType = collection.package_type || "General";
  return `${deliveryType} | ${serviceName} (${packageType})`;
}

function blockedReasonLabel(reason) {
  if (reason === "already_linked") return "Already linked to this group";
  if (reason === "freight_total_clash") {
    return "This vendor, service, delivery type, and package type cannot exist as both freight and total in the same group";
  }
  if (reason === "duplicate_identity") return "This group already has this vendor, service, delivery type, and package type";
  return "Cannot be linked";
}
