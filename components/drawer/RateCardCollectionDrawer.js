import { useEffect, useState } from "react";
import { Alert, Button, Collapse, Descriptions, Drawer, Input, message, Modal, Select, Space, Switch, Tag, Typography } from "antd";
import rateCardClient from "../../helpers/rate-card-client";
import RateCardTable from "../elements/RateCardTable";
import RateCardExcelImportForm from "../form/RateCardExcelImportForm";
import RateCardLinkPicker from "../form/RateCardLinkPicker";
import RateCardReplaceGroupModal from "../form/RateCardReplaceGroupModal";
import { vendorService } from "../../services/vendor.service";
import { rateCardService } from "../../services/rate.card.service";

const { Text } = Typography;
const FALLBACK_CURRENCIES = ["HKD", "USD", "EUR", "GBP", "CNY", "JPY", "AUD", "CAD", "SGD"];
const CURRENCY_OPTIONS = typeof Intl.supportedValuesOf === "function"
  ? Intl.supportedValuesOf("currency")
  : FALLBACK_CURRENCIES;

export default function RateCardCollectionDrawer({ collection, open, onClose, onUpdate }) {
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const [rateCard, setRateCard] = useState(null)
  const [priceChangeMap, setPriceChangeMap] = useState({})
  const [selectedCollectionId, setSelectedCollectionId] = useState(null)
  const [overviewName, setOverviewName] = useState("")
  const [overviewPublic, setOverviewPublic] = useState(false)
  const [overviewCurrency, setOverviewCurrency] = useState("HKD")
  const [isEditingOverview, setIsEditingOverview] = useState(false)
  const [isSavingOverview, setIsSavingOverview] = useState(false)
  const [editingCollectionId, setEditingCollectionId] = useState(null)
  const [editingName, setEditingName] = useState("")
  const [isSavingCollectionName, setIsSavingCollectionName] = useState(false)
  const [isDeletingGroup, setIsDeletingGroup] = useState(false)
  const [isRemovingCollection, setIsRemovingCollection] = useState(false)
  const [showUploadForm, setShowUploadForm] = useState(false)
  const [showLinkForm, setShowLinkForm] = useState(false)
  const [linkCollectionIds, setLinkCollectionIds] = useState([])
  const [isLinking, setIsLinking] = useState(false)
  const [showReplaceGroup, setShowReplaceGroup] = useState(false)
  const [isCopyingGroup, setIsCopyingGroup] = useState(false)
  const serviceTableList = collection?.rate_card_collection_list || (collection ? [collection] : [])
  const selectedCollection = serviceTableList.find((item) => String(item.collection_id) === String(selectedCollectionId)) || serviceTableList[0] || collection
  const groupId = collection?.rate_card_group_id || collection?.collection_id
  const displayName = collection?.name?.trim() || formatServiceTableLabel(serviceTableList[0], vendorServiceMap)

  async function refresh(rateCollection) {
    if (!rateCollection) {
      setRateCard(null)
      setPriceChangeMap({})
      return
    }
    setRateCard(null)
    setPriceChangeMap({})
    let rateList = await rateCardClient.listAllRateCardByCollectionId(rateCollection.collection_id, 'admin')
    setRateCard(parseRateListToRateCard(rateList))
  }

  async function savePriceUpdates(updates) {
    await rateCardService.updatePrices({ updates })
    await refresh(selectedCollection)
  }

  async function saveOverview() {
    const name = overviewName.trim()
    if (!name) {
      message.error("Rate card name is required")
      return
    }
    if (!/^[A-Z]{3}$/.test(overviewCurrency || "")) {
      message.error("Currency must be a three-letter code")
      return
    }

    try {
      setIsSavingOverview(true)
      const resp = await rateCardClient.updateRateCardGroup({
        groupId: groupId,
        name: name,
        isPublic: overviewPublic,
        currency: overviewCurrency,
      }, "admin")
      if (!resp?.data?.group_id) {
        throw new Error("Rate card details were not updated")
      }

      setOverviewName(resp.data.name)
      setOverviewPublic(resp.data.public)
      if (resp.data.currency) setOverviewCurrency(resp.data.currency)
      setIsEditingOverview(false)
      message.success("Rate card details updated")
      onUpdate?.({
        name: resp.data.name,
        public: resp.data.public,
      })
      await refresh(selectedCollection)
    } catch (err) {
      console.error(err)
      message.error(err?.message || "Unable to update rate card details")
    } finally {
      setIsSavingOverview(false)
    }
  }

  async function saveCollectionName(collectionId) {
    try {
      setIsSavingCollectionName(true)
      const resp = await rateCardClient.updateRateCardCollection({
        collectionId: collectionId,
        name: editingName,
      }, "admin")
      if (!resp?.data?.collection_id) {
        throw new Error("Rate card name was not updated")
      }
      setEditingCollectionId(null)
      setEditingName("")
      message.success("Rate card name updated")
      onUpdate?.({})
    } catch (err) {
      console.error(err)
      message.error(err?.message || "Unable to update rate card name")
    } finally {
      setIsSavingCollectionName(false)
    }
  }

  async function saveCollectionType(collection, nextType) {
    if (!nextType || nextType === collection.collection_type) return
    try {
      const resp = await rateCardClient.updateRateCardCollection({
        collectionId: collection.collection_id,
        name: collection.name || "",
        collectionType: nextType,
      }, "admin")
      if (!resp?.data?.collection_id) {
        throw new Error("Rate card type was not updated")
      }
      message.success("Rate card type updated")
      onUpdate?.({})
    } catch (err) {
      console.error(err)
      message.error(err?.message || "Unable to update rate card type")
    }
  }

  async function unlinkCollection(collection) {
    const isLast = serviceTableList.length <= 1
    Modal.confirm({
      title: isLast ? "Unlink the last rate card?" : "Unlink this rate card?",
      content: isLast
        ? "This is the last rate card. Unlinking it removes this group. The original owned rate card is kept."
        : "This group will no longer include this rate card. The original owned rate card is kept.",
      okText: "Unlink",
      cancelText: "Cancel",
      onOk: async () => {
        try {
          setIsRemovingCollection(true)
          const resp = await rateCardClient.unlinkRateCardCollection({
            groupId,
            collectionId: collection.collection_id,
          }, "admin")
          if (!resp?.data?.collection_id) {
            message.error("Rate card was not unlinked")
            return
          }
          if (resp.data.group_deleted) {
            message.success("Rate card deleted")
            onUpdate?.()
            return
          }
          message.success("Rate card unlinked")
          if (String(selectedCollectionId) === String(collection.collection_id)) {
            setSelectedCollectionId(null)
          }
          onUpdate?.({})
        } catch (err) {
          console.error(err)
          message.error(err?.message || "Unable to unlink rate card")
        } finally {
          setIsRemovingCollection(false)
        }
      },
    })
  }

  async function linkCollections() {
    if (linkCollectionIds.length < 1) {
      message.error("Select at least one rate card to link")
      return
    }
    try {
      setIsLinking(true)
      const resp = await rateCardClient.linkRateCardCollections({
        groupId,
        collectionIds: linkCollectionIds,
      }, "admin")
      if (!resp?.data?.linked_count) {
        throw new Error("Rate cards were not linked")
      }
      message.success(`Linked ${resp.data.linked_count} rate card${resp.data.linked_count === 1 ? "" : "s"}`)
      setShowLinkForm(false)
      setLinkCollectionIds([])
      onUpdate?.({})
    } catch (err) {
      console.error(err)
      message.error(err?.message || "Unable to link rate cards")
    } finally {
      setIsLinking(false)
    }
  }

  async function removeCollection(collection) {
    if (isLinkedMembership(collection)) {
      await unlinkCollection(collection)
      return
    }
    const isLast = serviceTableList.length <= 1
    const brokenLinkCount = Number(collection.linked_group_count) || 0
    const brokenLinkNote = brokenLinkCount > 0
      ? ` This also removes it from ${brokenLinkCount} other group${brokenLinkCount === 1 ? "" : "s"} that linked it.`
      : ""
    Modal.confirm({
      title: isLast ? "Delete this group?" : "Remove this rate card?",
      content: (isLast
        ? "This is the last rate card. The group and its customer assignments will also be removed. This cannot be undone."
        : "This removes this rate card and its customer assignments. Other rate cards in the group are kept. This cannot be undone.")
        + brokenLinkNote,
      okText: isLast ? "Delete" : "Remove",
      okButtonProps: { danger: true },
      cancelText: "Cancel",
      onOk: async () => {
        try {
          setIsRemovingCollection(true)
          const resp = await rateCardClient.deleteRateCardCollection({
            collectionId: collection.collection_id,
          }, "admin")
          if (!resp?.data?.deleted_count) {
            message.error("Rate card was not removed")
            return
          }
          if (resp.data.group_deleted) {
            message.success("Rate card deleted")
            onUpdate?.()
            return
          }
          message.success("Rate card removed")
          if (String(selectedCollectionId) === String(collection.collection_id)) {
            setSelectedCollectionId(null)
          }
          onUpdate?.({})
        } catch (err) {
          console.error(err)
          message.error(err?.message || "Unable to remove rate card")
        } finally {
          setIsRemovingCollection(false)
        }
      },
    })
  }

  async function copyGroup() {
    try {
      setIsCopyingGroup(true)
      const resp = await rateCardClient.copyRateCardGroup({ groupId }, "admin")
      if (!resp?.data?.group_id) {
        throw new Error("Rate card group was not copied")
      }
      message.success(`Created ${resp.data.name}`)
      onUpdate?.({})
    } catch (err) {
      console.error(err)
      message.error(err?.message || "Unable to copy rate card group")
    } finally {
      setIsCopyingGroup(false)
    }
  }

  async function deleteGroup() {
    const brokenLinkCount = serviceTableList.reduce((sum, item) => {
      if (isLinkedMembership(item)) return sum
      return sum + (Number(item.linked_group_count) || 0)
    }, 0)
    const brokenLinkNote = brokenLinkCount > 0
      ? ` Linked copies in ${brokenLinkCount} other group${brokenLinkCount === 1 ? "" : "s"} will disappear.`
      : ""
    Modal.confirm({
      title: "Delete this rate card?",
      content: `This removes the group, its owned rate cards, and customer assignments. Linked rate cards owned by other groups are kept.${brokenLinkNote} This cannot be undone.`,
      okText: "Delete",
      okButtonProps: { danger: true },
      cancelText: "Cancel",
      onOk: async () => {
        try {
          setIsDeletingGroup(true)
          const resp = await rateCardClient.deleteRateCardGroups({
            groupIds: [groupId],
          }, "admin")
          if (!resp?.data?.deleted_count) {
            message.error("Rate card was not deleted")
            return
          }
          message.success("Rate card deleted")
          onUpdate?.()
        } catch (err) {
          console.error(err)
          message.error(err?.message || "Unable to delete rate card")
        } finally {
          setIsDeletingGroup(false)
        }
      },
    })
  }

  useEffect(() => {
    setSelectedCollectionId(null)
    setShowUploadForm(false)
    setShowLinkForm(false)
    setLinkCollectionIds([])
    setEditingCollectionId(null)
    setEditingName("")
    setShowReplaceGroup(false)
  }, [groupId])

  useEffect(() => {
    setOverviewName(collection?.name || "")
    setOverviewPublic(collection?.public === true)
    setIsEditingOverview(false)
  }, [collection])

  useEffect(() => {
    refresh(selectedCollection)
  }, [selectedCollection?.collection_id])

  useEffect(() => {
    if (!isEditingOverview && rateCard?.currency) {
      setOverviewCurrency(rateCard.currency)
    }
  }, [rateCard?.currency, isEditingOverview])

  const hasUnsavedPriceChanges = Object.keys(priceChangeMap).length > 0
  const handleDrawerClose = () => {
    if (!hasUnsavedPriceChanges) {
      onClose()
      return
    }
    confirmDiscardPriceChanges("Closing", () => {
      setPriceChangeMap({})
      onClose()
    })
  }

  return (
    <>
      <Drawer
        title={displayName}
        placement="right"
        onClose={handleDrawerClose}
        open={open}
        width="75%"
      >
        {collection?.is_draft ? (
          <>
            <Space style={{ marginBottom: 16 }}>
              <Tag color="orange">Drafting</Tag>
              <Text type="secondary">This rate card is being prepared by an import job.</Text>
            </Space>
            {collection.rate_card_import_job_id ? (
              <RateCardExcelImportForm
                groupId={groupId}
                initialJobId={collection.rate_card_import_job_id}
                open={open}
                description="Review completed worksheets and draft cards before submitting this rate card."
                completionMessage="The reviewed rate card was submitted."
                onCompleted={() => onUpdate?.()}
                onCancelled={() => onUpdate?.()}
              />
            ) : (
              <Alert
                type="error"
                showIcon
                message="The import job for this draft rate card could not be found."
              />
            )}
          </>
        ) : (
          <>
            {renderOverview({
              name: overviewName,
              displayName,
              isPublic: overviewPublic,
              currency: overviewCurrency,
              isEditing: isEditingOverview,
              isSaving: isSavingOverview,
              showUploadForm,
              setName: setOverviewName,
              setIsPublic: setOverviewPublic,
              setCurrency: setOverviewCurrency,
              onEdit: () => setIsEditingOverview(true),
              onCancel: () => {
                setOverviewName(collection?.name || "")
                setOverviewPublic(collection?.public === true)
                setOverviewCurrency(rateCard?.currency || "HKD")
                setIsEditingOverview(false)
              },
              onSave: saveOverview,
              onDelete: deleteGroup,
              isDeleting: isDeletingGroup,
              onCopy: copyGroup,
              isCopying: isCopyingGroup,
              onReplace: () => setShowReplaceGroup(true),
              onToggleUpload: () => setShowUploadForm((current) => !current),
              onToggleLink: () => setShowLinkForm((current) => !current),
              showLinkForm,
            })}

            {showLinkForm && (
              <div style={{ marginBottom: 24 }}>
                <Text style={{ display: "block", marginBottom: 12 }}>
                  Link rate cards owned by other groups. This group can assign them but cannot edit them.
                </Text>
                <div style={{ marginBottom: 12 }}>
                  <RateCardLinkPicker
                    groupId={groupId}
                    value={linkCollectionIds}
                    onChange={setLinkCollectionIds}
                    disabled={isLinking}
                  />
                </div>
                <Space>
                  <Button type="primary" loading={isLinking} onClick={linkCollections}>
                    Link Selected
                  </Button>
                  <Button
                    disabled={isLinking}
                    onClick={() => {
                      setShowLinkForm(false)
                      setLinkCollectionIds([])
                    }}
                  >
                    Cancel
                  </Button>
                </Space>
              </div>
            )}

            <div style={{ display: showUploadForm ? "block" : "none", marginBottom: showUploadForm ? 24 : 0 }}>
              <RateCardExcelImportForm
                groupId={groupId}
                open={open}
                submitLabel="Start Review"
                description="CSV is added as a rate card immediately. Workbook worksheets still appear as drafts and are added after you submit. Existing rate cards are kept."
                completionMessage="The reviewed rate cards were added."
                onStarted={() => onUpdate?.({})}
                onCompleted={() => onUpdate?.({})}
                onCancelled={() => onUpdate?.({})}
              />
            </div>

            {renderServiceTableList({
              serviceTableList,
              selectedCollectionId,
              setSelectedCollectionId,
              rateCard,
              priceChangeMap,
              setPriceChangeMap,
              savePriceUpdates,
              vendorServiceMap,
              editingCollectionId,
              editingName,
              isSavingCollectionName,
              onStartRename: (collection) => {
                setEditingCollectionId(collection.collection_id)
                setEditingName(collection.name || "")
              },
              onChangeName: setEditingName,
              onCancelRename: () => {
                setEditingCollectionId(null)
                setEditingName("")
              },
              onSaveName: saveCollectionName,
              onChangeType: saveCollectionType,
              isRemovingCollection,
              onRemove: removeCollection,
            })}
          </>
        )}
      </Drawer >
      <RateCardReplaceGroupModal
        open={showReplaceGroup}
        group={collection}
        onClose={() => setShowReplaceGroup(false)}
        onReplaced={() => {
          setShowReplaceGroup(false)
          onUpdate?.({})
        }}
      />
    </>
  )
}

function renderOverview({
  name,
  displayName,
  isPublic,
  currency,
  isEditing,
  isSaving,
  isDeleting,
  isCopying,
  showUploadForm,
  showLinkForm,
  setName,
  setIsPublic,
  setCurrency,
  onEdit,
  onCancel,
  onSave,
  onDelete,
  onCopy,
  onReplace,
  onToggleUpload,
  onToggleLink,
}) {
  return (
    <div style={{ marginBottom: 24 }}>
      <Space
        align="center"
        style={{ width: "100%", justifyContent: "space-between", marginBottom: 12 }}
      >
        <Text strong>Overview</Text>
        <Space wrap>
          <Button onClick={onToggleUpload}>
            {showUploadForm ? "Close Review" : "Add Rate Card"}
          </Button>
          <Button onClick={onToggleLink}>
            {showLinkForm ? "Close Link" : "Link Rate Cards"}
          </Button>
          {isEditing ? (
            <>
              <Button onClick={onCancel} disabled={isSaving}>Cancel</Button>
              <Button type="primary" onClick={onSave} loading={isSaving}>Save</Button>
            </>
          ) : (
            <>
              <Button onClick={onEdit}>Edit</Button>
              <Button onClick={onCopy} loading={isCopying}>Copy</Button>
              <Button onClick={onReplace}>Replace</Button>
              <Button danger onClick={onDelete} loading={isDeleting}>Delete</Button>
            </>
          )}
        </Space>
      </Space>
      <Descriptions
        layout="horizontal"
        bordered
        size="small"
        column={3}
        labelStyle={{ fontWeight: 600 }}
      >
        <Descriptions.Item label="Name">
          {isEditing ? <Input value={name} maxLength={255} onChange={(event) => setName(event.target.value)} /> : displayName}
        </Descriptions.Item>
        <Descriptions.Item label="Visibility">
          {isEditing ? (
            <Space>
              <Switch checked={isPublic} onChange={setIsPublic} />
              <Text>{isPublic ? "Public" : "Private"}</Text>
            </Space>
          ) : (
            isPublic ? <Tag color="green">Public</Tag> : <Tag>Private</Tag>
          )}
        </Descriptions.Item>
        <Descriptions.Item label="Currency">
          {isEditing ? (
            <Select
              showSearch
              value={currency}
              options={CURRENCY_OPTIONS.map((value) => ({ value, label: value }))}
              onChange={setCurrency}
              style={{ width: "100%" }}
            />
          ) : (
            currency || "N/A"
          )}
        </Descriptions.Item>
      </Descriptions>
    </div>
  )
}

function renderServiceTableList({
  serviceTableList,
  selectedCollectionId,
  setSelectedCollectionId,
  rateCard,
  priceChangeMap,
  setPriceChangeMap,
  savePriceUpdates,
  vendorServiceMap,
  editingCollectionId,
  editingName,
  isSavingCollectionName,
  onStartRename,
  onChangeName,
  onCancelRename,
  onSaveName,
  onChangeType,
  isRemovingCollection,
  onRemove,
}) {
  const ownedTables = serviceTableList.filter((collection) => !isLinkedMembership(collection))
  const linkedTables = serviceTableList.filter((collection) => isLinkedMembership(collection))
  const listProps = {
    selectedCollectionId,
    setSelectedCollectionId,
    rateCard,
    priceChangeMap,
    setPriceChangeMap,
    savePriceUpdates,
    vendorServiceMap,
    editingCollectionId,
    editingName,
    isSavingCollectionName,
    onStartRename,
    onChangeName,
    onCancelRename,
    onSaveName,
    onChangeType,
    isRemovingCollection,
    onRemove,
  }

  return (
    <>
      {ownedTables.length > 0 && renderServiceTableSection({
        title: "Rate Cards",
        collections: ownedTables,
        linkedSection: false,
        ...listProps,
      })}
      {linkedTables.length > 0 && renderServiceTableSection({
        title: "Linked Rate Cards",
        collections: linkedTables,
        linkedSection: true,
        ...listProps,
      })}
    </>
  )
}

function renderServiceTableSection({
  title,
  collections,
  linkedSection,
  selectedCollectionId,
  setSelectedCollectionId,
  rateCard,
  priceChangeMap,
  setPriceChangeMap,
  savePriceUpdates,
  vendorServiceMap,
  editingCollectionId,
  editingName,
  isSavingCollectionName,
  onStartRename,
  onChangeName,
  onCancelRename,
  onSaveName,
  onChangeType,
  isRemovingCollection,
  onRemove,
}) {
  const changedPriceList = Object.values(priceChangeMap)
  const selectedInSection = collections.some((collection) => String(collection.collection_id) === String(selectedCollectionId))

  return (
    <div style={{ marginBottom: 24 }}>
      <Text strong style={{ display: "block", marginBottom: 8 }}>{title}</Text>
      <Collapse
        accordion
        activeKey={selectedInSection ? String(selectedCollectionId) : undefined}
        onChange={(key) => {
          if (editingCollectionId) return
          if (changedPriceList.length <= 0) {
            setSelectedCollectionId(key || null)
            return
          }
          confirmDiscardPriceChanges("Switching tables", () => {
            setPriceChangeMap({})
            setSelectedCollectionId(key || null)
          })
        }}
      >
        {collections.map((collection) => {
          const identity = formatServiceTableLabel(collection, vendorServiceMap)
          const customName = collection.name?.trim()
          const isEditingName = String(editingCollectionId) === String(collection.collection_id)
          const linked = linkedSection || isLinkedMembership(collection)
          const linkedGroupCount = linked ? 0 : Number(collection.linked_group_count) || 0
          return (
          <Collapse.Panel
            key={String(collection.collection_id)}
            header={
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, width: "100%" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  {isEditingName ? (
                    <Space onClick={(event) => event.stopPropagation()}>
                      <Input
                        value={editingName}
                        maxLength={255}
                        placeholder={identity}
                        onChange={(event) => onChangeName(event.target.value)}
                        onPressEnter={() => onSaveName(collection.collection_id)}
                        style={{ width: 280 }}
                      />
                      <Button
                        type="primary"
                        size="small"
                        loading={isSavingCollectionName}
                        onClick={() => onSaveName(collection.collection_id)}
                      >
                        Save
                      </Button>
                      <Button
                        size="small"
                        disabled={isSavingCollectionName}
                        onClick={onCancelRename}
                      >
                        Cancel
                      </Button>
                    </Space>
                  ) : (
                    <Space align="start">
                      <div>
                        <div>
                          {customName || identity}
                          {collection.collection_type ? (
                            <Tag style={{ marginLeft: 8 }}>{String(collection.collection_type).toUpperCase()}</Tag>
                          ) : null}
                        </div>
                        {customName && customName !== identity && (
                          <Text type="secondary" style={{ fontSize: 12, display: "block" }}>{identity}</Text>
                        )}
                        {linked && (
                          <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                            Owned by {collection.owner_group_name || "another group"}
                          </Text>
                        )}
                        {linkedGroupCount > 0 && (
                          <Text type="secondary" style={{ fontSize: 12, display: "block" }}>
                            Linked by {linkedGroupCount} other group{linkedGroupCount === 1 ? "" : "s"}
                          </Text>
                        )}
                      </div>
                      {!linked && (
                        <>
                          <Select
                            size="small"
                            value={collection.collection_type}
                            style={{ width: 110 }}
                            onClick={(event) => event.stopPropagation()}
                            onChange={(value) => onChangeType(collection, value)}
                            options={["freight", "total"].map((type) => ({
                              value: type,
                              label: type.toUpperCase(),
                            }))}
                          />
                          <Button
                            size="small"
                            onClick={(event) => {
                              event.stopPropagation()
                              onStartRename(collection)
                            }}
                          >
                            Rename
                          </Button>
                        </>
                      )}
                      <Button
                        size="small"
                        danger
                        loading={isRemovingCollection}
                        onClick={(event) => {
                          event.stopPropagation()
                          onRemove(collection)
                        }}
                      >
                        {linked ? "Unlink" : "Remove"}
                      </Button>
                    </Space>
                  )}
                </div>
                {String(collection.collection_id) === String(selectedCollectionId) && !linked && (
                  <Space onClick={(event) => event.stopPropagation()}>
                    <Button
                      type="primary"
                      size="small"
                      disabled={changedPriceList.length <= 0}
                      onClick={async () => {
                        await savePriceUpdates(changedPriceList)
                        setPriceChangeMap({})
                        message.success("Rate prices updated")
                      }}
                    >
                      Save Price Changes
                    </Button>
                    <Button
                      size="small"
                      disabled={changedPriceList.length <= 0}
                      onClick={() => setPriceChangeMap({})}
                    >
                      Cancel
                    </Button>
                    <Text type="secondary">{changedPriceList.length} changed</Text>
                  </Space>
                )}
              </div>
            }
          >
            {String(collection.collection_id) === String(selectedCollectionId) && (
              !!rateCard && (
                <RateCardTable
                  rateCard={rateCard}
                  editable={!linked}
                  priceChangeMap={priceChangeMap}
                  onPriceChangeMapChange={setPriceChangeMap}
                />
              )
            )}
          </Collapse.Panel>
          )
        })}
      </Collapse>
    </div>
  )
}

function confirmDiscardPriceChanges(action, onDiscard) {
  Modal.confirm({
    title: "Discard unsaved changes?",
    content: `You have unsaved rate card changes. ${action} will discard them.`,
    okText: "Discard Changes",
    cancelText: "Keep Editing",
    onOk: onDiscard,
  })
}

function formatServiceTableLabel(collection, vendorServiceMap) {
  if (!collection) return "N/A"
  const serviceName = formatServiceName(collection, vendorServiceMap)
  const deliveryType = collection.delivery_type?.toUpperCase() || "N/A"
  const packageType = collection.package_type || "General"
  return `${deliveryType} | ${serviceName} (${packageType})`
}

function isLinkedMembership(collection) {
  return collection?.membership === "linked"
}

function formatServiceName(collection, vendorServiceMap) {
  if (!collection) return "N/A"
  return vendorServiceMap?.[`${collection.vendor};${collection.vendor_service}`] || collection.vendor_service || "N/A"
}

function parseRateListToRateCard(rateList) {
  let rateCard = {
    zone: {},
    country: {},
    recordCount: rateList?.length || 0,
    currency: rateList?.[0]?.price_ccy || null,
    weightUnit: rateList?.[0]?.weight_unit || "KGS",
  };
  let minWeight = null
  let maxWeight = null
  let openEndedFrom = null
  let weightRangeMetaMap = {}

  for (let record of rateList || []) {
    const weightFrom = Number(record.weight_from)
    const weightTill = record.weight_till == null ? null : Number(record.weight_till)

    let weightRange = `${record.weight_from}`
    if (record.weight_till == null) {
      weightRange = ">" + weightRange
    } else if (record.weight_till > record.weight_from) {
      weightRange += `-${record.weight_till}`
    }
    weightRangeMetaMap[weightRange] = {
      weightFrom: weightFrom,
      weightTill: weightTill,
    }

    if (!isNaN(weightFrom)) {
      minWeight = minWeight == null ? weightFrom : Math.min(minWeight, weightFrom)
      if (record.weight_till == null) {
        openEndedFrom = openEndedFrom == null ? weightFrom : Math.min(openEndedFrom, weightFrom)
      } else if (!isNaN(weightTill)) {
        maxWeight = maxWeight == null ? weightTill : Math.max(maxWeight, weightTill)
      }
    }

    switch (record.to_code_type.toLowerCase()) {
      case "zone":
        if (!rateCard.zone[record.to_code]) rateCard.zone[record.to_code] = {}
        rateCard.zone[record.to_code][weightRange] = { id: record.id, price: record.price_amt, priceType: record.price_type }
        break;
      case "country_alpha_2":
        if (!rateCard.country[record.to_code]) rateCard.country[record.to_code] = {}
        rateCard.country[record.to_code][weightRange] = { id: record.id, price: record.price_amt, priceType: record.price_type }
        break;
    }
  }

  let table = {
    zoneColumnList: Object.keys(rateCard.zone).sort(),
    countryColumnList: Object.keys(rateCard.country).sort(),
    rowList: [],
    recordCount: rateCard.recordCount,
    currency: rateCard.currency,
    weightUnit: rateCard.weightUnit,
  }
  table.columnList = [...table.zoneColumnList, ...table.countryColumnList]
  table.destinationCount = table.columnList.length
  table.weightRangeLabel = formatWeightRangeSummary({ minWeight, maxWeight, openEndedFrom, weightUnit: table.weightUnit })

  let weightRangeRowMap = {}
  let entries = [...Object.entries(rateCard.zone), ...Object.entries(rateCard.country)]
  entries.map(([code, weightRangeRateMap]) => {
    Object.entries(weightRangeRateMap).map(([weightRange, rateCell]) => {
      let rowMap = weightRangeRowMap[weightRange] || {}
      rowMap[code] = rateCell.price
      rowMap._rateCardIdMap = {
        ...(rowMap._rateCardIdMap || {}),
        [code]: rateCell.id,
      }
      rowMap._priceTypeMap = {
        ...(rowMap._priceTypeMap || {}),
        [code]: rateCell.priceType,
      }

      weightRangeRowMap[weightRange] = rowMap
    })
  })

  Object.entries(weightRangeRowMap).map(([weightRange, rowMap]) => {
    const meta = weightRangeMetaMap[weightRange] || {}
    table.rowList.push({
      key: weightRange,
      weightRange: weightRange,
      _weightFrom: meta.weightFrom,
      _weightTill: meta.weightTill,
      ...rowMap
    })
  })

  return table
}

function formatWeightRangeSummary({ minWeight, maxWeight, openEndedFrom, weightUnit }) {
  if (minWeight == null) return "N/A"
  const unit = weightUnit || "KGS"
  if (openEndedFrom != null) return `${minWeight} - >${openEndedFrom} ${unit}`
  return `${minWeight} - ${maxWeight} ${unit}`
}