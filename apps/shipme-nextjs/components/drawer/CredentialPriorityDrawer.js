import { useEffect, useState } from "react";
import { Button, Drawer, Space, Spin, Table, Tag, message } from "antd";
import { HolderOutlined } from "@ant-design/icons";
import { credentialService } from "../../services/credential.service";
import { VENDOR_MAP } from "../constants/vendor";

export default function CredentialPriorityDrawer({ open, onClose, onSuccess }) {
  const [credentialList, setCredentialList] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!open) return
    setIsLoading(true)
    credentialService.all({}).then(resp => {
      setCredentialList(resp.data.map(result => ({ ...result.attributes, id: result.id })))
    }).catch(() => {
      message.error("Failed to load credentials")
    }).finally(() => {
      setIsLoading(false)
    })
  }, [open]);

  const moveRow = (fromIndex, toIndex) => {
    if (fromIndex === null || fromIndex === toIndex) return
    const newList = [...credentialList]
    const [moved] = newList.splice(fromIndex, 1)
    newList.splice(toIndex, 0, moved)
    setCredentialList(newList)
  }

  const save = () => {
    setIsSaving(true)
    credentialService.updatePriority(credentialList.map(credential => credential.id)).then(() => {
      message.success("Priority updated")
      onSuccess()
      onClose()
    }).catch(() => {
      message.error("Failed to update priority")
    }).finally(() => {
      setIsSaving(false)
    })
  }

  const columns = [
    { title: '', key: 'drag', width: 40, render: () => <HolderOutlined style={{ cursor: 'grab' }} /> },
    { title: 'Priority', key: 'priority', width: 80, render: (text, record, index) => index + 1 },
    { title: 'Partner', key: 'partner', render: (text, record) => VENDOR_MAP[record.partner]?.name },
    { title: 'Display Name', key: 'display_name', dataIndex: 'display_name' },
    { title: 'Account Number', key: 'account_no', dataIndex: 'account_no' },
    { title: 'Status', key: 'blocked', render: (text, record) => record.blocked ? <Tag color="red">Blocked</Tag> : null },
  ]

  return (
    <Drawer
      title="Edit Credential Priority"
      placement="right"
      onClose={onClose}
      open={open}
      width="60%"
      extra={
        <Space>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" onClick={save} loading={isSaving} disabled={isLoading || credentialList.length <= 0}>Save</Button>
        </Space>
      }
    >
      <p>Drag rows to reorder. The top row is priority 1. When two credentials quote the same amount, the higher priority one places the order.</p>
      <Spin spinning={isLoading}>
        <Table
          columns={columns}
          dataSource={credentialList}
          rowKey="id"
          pagination={false}
          size="small"
          onRow={(record, index) => ({
            draggable: true,
            onDragStart: (e) => {
              e.dataTransfer.effectAllowed = 'move'
              setDragIndex(index)
            },
            onDragOver: (e) => {
              e.preventDefault()
              e.dataTransfer.dropEffect = 'move'
            },
            onDrop: (e) => {
              e.preventDefault()
              moveRow(dragIndex, index)
              setDragIndex(null)
            },
            onDragEnd: () => { setDragIndex(null) },
            style: { cursor: 'move', opacity: dragIndex === index ? 0.4 : 1 },
          })}
        />
      </Spin>
    </Drawer>
  )
}
