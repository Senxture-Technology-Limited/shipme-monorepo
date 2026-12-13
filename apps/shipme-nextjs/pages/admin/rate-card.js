
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import RateCardCreateOrUpdateForm from "../../components/form/RateCardCreateOrUpdateForm";
import RateCardCollectionTable from "../../components/table/RateCardCollectionTable";
import RateCardCollectionDrawer from "../../components/drawer/RateCardCollectionDrawer";
import { Button, Drawer, Form, Input, message, Modal, Space, Switch, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { vendorService } from "../../services/vendor.service";

let rateCardClient = require('../../helpers/rate-card-client')
const { Text, Title } = Typography;

function RateCard() {
  const router = useRouter();
  const [mergeForm] = Form.useForm();
  const vendorServiceMap = vendorService.getVendorServiceMap();
  const requestedGroupId = Array.isArray(router.query.group_id)
    ? router.query.group_id[0]
    : router.query.group_id;

  const [rateCardCollectionList, setRateCardCollectionList] = useState([])
  const [collectionPagination, setCollectionPagination] = useState({ page: 1, size: 30, total: 0 });
  const [collection, setCollection] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showMergeForm, setShowMergeForm] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [selectedRateCards, setSelectedRateCards] = useState([]);
  const [name, setName] = useState("");
  const searchedNameRef = useRef("");

  const applySearch = (rawValue) => {
    const nextName = String(rawValue || "").trim()
    if (nextName === searchedNameRef.current) return
    searchedNameRef.current = nextName
    setName(nextName)
    const nextPagination = { ...collectionPagination, page: 1 }
    setCollectionPagination(nextPagination)
    setSelectedRowKeys([])
    setSelectedRateCards([])
    refresh(nextPagination, nextName)
  }

  const refresh = async (pagination, searchName = name) => {
    const query = searchName ? { name: searchName } : {}
    const resp = await rateCardClient.listRateCardCollection(query, pagination.page, pagination.size, 'admin')
    const list = resp?.data?.list || []
    setRateCardCollectionList(list)
    setCollectionPagination(resp?.data?.pagination || collectionPagination)
    return list
  }

  useEffect(() => { refresh(collectionPagination) }, []);
  useEffect(() => {
    if (!router.isReady || !requestedGroupId) return

    // Load direct links independently from the paginated table.
    let cancelled = false
    rateCardClient.listAssignableRateCardGroups('admin').then((resp) => {
      if (cancelled) return
      const requestedGroup = (resp?.data || []).find((group) => (
        String(group.rate_card_group_id || group.collection_id) === String(requestedGroupId)
      ))
      if (!requestedGroup) {
        message.error("Rate card not found")
        return
      }
      setCollection(requestedGroup)
    }).catch((err) => {
      if (cancelled) return
      console.error(err)
      message.error("Unable to load rate card")
    })

    return () => {
      cancelled = true
    }
  }, [router.isReady, requestedGroupId]);

  const closeMergeForm = () => {
    setShowMergeForm(false)
    mergeForm.resetFields()
  }

  const openMergeForm = () => {
    const primaryRateCard = selectedRateCards[0]
    const collectionNames = {}
    getSelectedServiceTables(selectedRateCards).forEach((collection) => {
      collectionNames[collection.collection_id] = getDefaultServiceTableName(collection, vendorServiceMap)
    })
    mergeForm.setFieldsValue({
      name: getDefaultMergeName(primaryRateCard),
      public: primaryRateCard?.public === true,
      collection_names: collectionNames,
    })
    setShowMergeForm(true)
  }

  const mergeRateCards = async () => {
    try {
      const values = await mergeForm.validateFields()
      const serviceTables = getSelectedServiceTables(selectedRateCards)
      if (serviceTables.length < 2) {
        message.error("Select at least two owned rate cards to merge. Linked rate cards cannot be merged.")
        return
      }
      const collectionIds = serviceTables.map((collection) => collection.collection_id)
      const collectionNames = serviceTables.map((collection) => ({
        collection_id: collection.collection_id,
        name: values.collection_names?.[collection.collection_id] || "",
      }))

      setIsMerging(true)
      const resp = await rateCardClient.mergeRateCardCollection({
        name: values.name,
        isPublic: values.public,
        collectionIds: collectionIds,
        collectionNames: collectionNames,
      }, 'admin')
      if (!resp?.data?.group_id || resp.data.member_count !== collectionIds.length) {
        throw new Error("Merge failed before the rate card group was created")
      }

      const linkedCustomerCount = resp?.data?.linked_customer_count || 0
      message.success(`Rate cards merged and linked to ${linkedCustomerCount} customer${linkedCustomerCount === 1 ? '' : 's'}`)
      setSelectedRowKeys([])
      setSelectedRateCards([])
      closeMergeForm()
      await refresh(collectionPagination)
    } catch (err) {
      if (!err?.errorFields) {
        console.error(err)
        message.error(err?.message || "Unable to merge rate cards")
      }
    } finally {
      setIsMerging(false)
    }
  }

  const deleteSelectedRateCards = () => {
    const groupIds = selectedRateCards.map((rateCard) => rateCard.rate_card_group_id || rateCard.collection_id).filter(Boolean)
    if (groupIds.length < 1) return
    const count = groupIds.length
    const brokenLinkCount = selectedRateCards.reduce((sum, rateCard) => {
      return sum + (rateCard.rate_card_collection_list || []).reduce((inner, collection) => {
        if (collection?.membership === "linked") return inner
        return inner + (Number(collection?.linked_group_count) || 0)
      }, 0)
    }, 0)
    const brokenLinkNote = brokenLinkCount > 0
      ? ` Linked copies in ${brokenLinkCount} other group${brokenLinkCount === 1 ? "" : "s"} will disappear.`
      : ""
    Modal.confirm({
      title: `Delete ${count} rate card${count === 1 ? "" : "s"}?`,
      content: `This removes the groups, their owned rate cards, and customer assignments. Linked rate cards owned by other groups are kept.${brokenLinkNote} This cannot be undone.`,
      okText: "Delete",
      okButtonProps: { danger: true },
      cancelText: "Cancel",
      onOk: async () => {
        try {
          setIsDeleting(true)
          const resp = await rateCardClient.deleteRateCardGroups({
            groupIds,
          }, "admin")
          if (!resp?.data?.deleted_count) {
            message.error("Rate cards were not deleted")
            return
          }
          const linkedCustomerCount = resp?.data?.linked_customer_count || 0
          message.success(
            linkedCustomerCount > 0
              ? `Deleted ${resp.data.deleted_count} rate card${resp.data.deleted_count === 1 ? "" : "s"} and ${linkedCustomerCount} customer assignment${linkedCustomerCount === 1 ? "" : "s"}`
              : `Deleted ${resp.data.deleted_count} rate card${resp.data.deleted_count === 1 ? "" : "s"}`
          )
          const deletedIdSet = new Set(groupIds.map(String))
          const openGroupId = collection?.rate_card_group_id || collection?.collection_id
          if (openGroupId && deletedIdSet.has(String(openGroupId))) {
            setCollection(null)
          }
          setSelectedRowKeys([])
          setSelectedRateCards([])
          await refresh(collectionPagination)
        } catch (err) {
          console.error(err)
          message.error(err?.message || "Unable to delete rate cards")
        } finally {
          setIsDeleting(false)
        }
      },
    })
  }

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          <div className="col-xxl-12 col-xl-12 col-lg-12">
            <div className="card">
              <div className="card-body">
                <Space
                  align="start"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 16 }}
                >
                  <div>
                    <Title level={4} style={{ marginBottom: 4 }}>Rate Cards</Title>
                    <Text type="secondary">Manage rate card groups and the rate cards they contain.</Text>
                  </div>
                  <Space>
                    <Button
                      danger
                      disabled={selectedRowKeys.length < 1}
                      loading={isDeleting}
                      onClick={deleteSelectedRateCards}
                    >
                      Delete
                    </Button>
                    <Button
                      disabled={selectedRowKeys.length < 2}
                      onClick={openMergeForm}
                    >
                      Merge Rate Cards
                    </Button>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={() => setShowCreateForm(true)}
                    >
                      Create Rate Card
                    </Button>
                  </Space>
                </Space>

                <Input.Search
                  allowClear
                  placeholder="Search rate card or included collection"
                  style={{ width: 280, marginBottom: 16 }}
                  onBlur={(event) => applySearch(event.target.value)}
                  onSearch={applySearch}
                />

                <RateCardCollectionTable
                  collectionList={rateCardCollectionList}
                  pagination={collectionPagination}
                  rowSelection={{
                    selectedRowKeys: selectedRowKeys,
                    onChange: (keys, rows) => {
                      const liveRows = rows.filter((row) => !row.is_draft)
                      setSelectedRowKeys(liveRows.map((row) => row.rate_card_group_id || row.collection_id))
                      setSelectedRateCards(liveRows)
                    },
                    getCheckboxProps: (record) => ({ disabled: record.is_draft === true }),
                  }}
                  onPageChange={(page) => {
                    const newPagination = { ...collectionPagination, page: page }
                    setCollectionPagination(newPagination)
                    setSelectedRowKeys([])
                    setSelectedRateCards([])
                    refresh(newPagination)
                  }}
                  onRowClick={(collection) => {
                    setCollection(collection)
                  }}
                />
              </div>
            </div>
          </div>
        </div>
        <RateCardCollectionDrawer
          collection={collection}
          onClose={() => {
            setCollection(null)
            refresh(collectionPagination)
          }}
          open={!!collection}
          onUpdate={async (updates) => {
            if (updates) {
              setCollection((current) => ({ ...current, ...updates }))
              const refreshedList = await refresh(collectionPagination)
              setCollection((current) => {
                const currentGroupId = current?.rate_card_group_id || current?.collection_id
                return refreshedList.find((item) => (
                  String(item.rate_card_group_id || item.collection_id) === String(currentGroupId)
                )) || current
              })
              return
            }
            setCollection(null)
            await refresh(collectionPagination)
          }}
        />
        <Drawer
          title="Create Rate Card"
          placement="right"
          width="50%"
          open={showCreateForm}
          onClose={() => setShowCreateForm(false)}
        >
          <RateCardCreateOrUpdateForm
            open={showCreateForm}
            onStarted={() => refresh(collectionPagination)}
            onCancelled={() => refresh(collectionPagination)}
            onSubmit={(resp) => {
              setShowCreateForm(false)
              refresh(collectionPagination)
            }}
          />
        </Drawer>
        <Modal
          title="Merge Rate Cards"
          open={showMergeForm}
          onOk={mergeRateCards}
          onCancel={closeMergeForm}
          okText="Merge Rate Cards"
          confirmLoading={isMerging}
          width={720}
          forceRender
        >
          <Form
            form={mergeForm}
            layout="vertical"
            initialValues={{ public: false }}
          >
            <Form.Item
              name="name"
              label="Rate Card Name"
              rules={[{ required: true, whitespace: true, message: "Missing rate card name" }]}
            >
              <Input maxLength={255} />
            </Form.Item>
            <div style={{ marginBottom: 24 }}>
              <Text style={{ display: "block", marginBottom: 8 }}>Rate Cards</Text>
              <div style={{ maxHeight: 280, overflowY: "auto" }}>
                {getSelectedServiceTables(selectedRateCards).map((collection) => (
                  <Form.Item
                    key={collection.collection_id}
                    name={["collection_names", collection.collection_id]}
                    label={formatServiceTableLabel(collection, vendorServiceMap)}
                    style={{ marginBottom: 12 }}
                  >
                    <Input maxLength={255} placeholder={formatServiceTableLabel(collection, vendorServiceMap)} />
                  </Form.Item>
                ))}
              </div>
            </div>
            <Form.Item
              name="public"
              label="Public"
              valuePropName="checked"
            >
              <Switch />
            </Form.Item>
          </Form>
        </Modal>
      </LayoutAdmin>
    </>
  );
}
export default RateCard;

function getDefaultMergeName(rateCard) {
  return rateCard?.name?.trim()
    || rateCard?.rate_card_collection_list?.[0]?.name?.trim()
    || "Merged Rate Card"
}

function getSelectedServiceTables(rateCards) {
  const seen = new Set()
  const tables = []
  rateCards.forEach((rateCard) => {
    (rateCard.rate_card_collection_list || [rateCard]).forEach((collection) => {
      if (!collection?.collection_id || seen.has(collection.collection_id)) return
      if (collection.membership === "linked") return
      seen.add(collection.collection_id)
      tables.push(collection)
    })
  })
  return tables
}

function getDefaultServiceTableName(collection, vendorServiceMap) {
  return collection?.name?.trim() || formatServiceTableLabel(collection, vendorServiceMap)
}

function formatServiceTableLabel(collection, vendorServiceMap) {
  if (!collection) return "N/A"
  const serviceName = vendorServiceMap?.[`${collection.vendor};${collection.vendor_service}`] || collection.vendor_service || "N/A"
  const deliveryType = collection.delivery_type?.toUpperCase() || "N/A"
  const packageType = collection.package_type || "General"
  return `${deliveryType} | ${serviceName} (${packageType})`
}
