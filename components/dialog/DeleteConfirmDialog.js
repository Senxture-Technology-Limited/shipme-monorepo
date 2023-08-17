
import React from 'react';
import { Button, Modal, Form, Input } from 'antd';

export default function DeleteConfirmDialog({ title, content, open, handleOk, handleCancel }) {
  const [form] = Form.useForm();

  return <>
    <Modal
      title={title}
      open={open}
      onOk={() => {
        form.validateFields().then(values => {
          handleOk(values.confirmation)
        }).catch(info => {
          console.log('Validation failed:', info);
        })
      }}
      onCancel={() => {
        form.resetFields()
        handleCancel()
      }}
    >
      <Form form={form} layout="vertical" name="user_input_form">
        {content}
        <Form.Item
          name="confirmation"
          rules={[{ required: true, message: 'Confirmation is required' }]}
        >
          <Input />
        </Form.Item>
      </Form>
    </Modal>
  </>
}