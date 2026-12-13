import { MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, DatePicker, Descriptions, Form, Input, InputNumber, Select, Space, theme } from "antd";
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc'; // import plugin

dayjs.extend(utc);

export default function CustomerForm({ customer, onSubmit, submitBtnText, onCancel }) {
  const [form] = Form.useForm();

  return (
    <>
      <Form
        form={form}
        name="advanced_search"
        initialValues={{
          acct_no: customer?.acct_no,
          company: customer?.company,
          registered_at: customer && dayjs.utc(customer?.registered_at),
          manager: customer?.manager,
          payment_term_in_days: customer?.payment_term_in_days,
          payment_schedule: customer?.payment_schedule,
          status: customer?.status,
          credit_limit: customer?.credit_limit,
          discount: customer?.discount,
          contact_list: customer?.contact_list,
          address: customer?.address,
          remarks: customer?.remarks,
        }}
      >
        <Descriptions bordered column={{ xxl: 1, xl: 1, lg: 1, md: 1, sm: 1, xs: 1 }}>
          <Descriptions.Item label="Acct No.">
            <Form.Item name="acct_no" rules={[{ required: true, message: 'missing' }]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Company">
            <Descriptions.Item label="Acct No.">
              <Form.Item name="company" rules={[{ required: true, message: 'missing' }]}><Input /></Form.Item>
            </Descriptions.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Open Acc Date">
            <Form.Item name="registered_at" rules={[{ required: true, message: 'missing' }]}><DatePicker format="YYYY-MM-DD" /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Manager">
            <Form.Item name="manager" rules={[{ required: true, message: 'missing' }]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Payment Term (days)">
            <Form.Item name="payment_term_in_days" rules={[
              { required: true, message: 'missing' },
              {
                validator: (_, value) =>
                  !!value && !Number.isInteger(value) ? Promise.reject(new Error('require integer')) : Promise.resolve()
              },
            ]}><InputNumber min={1} step={1} /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Payment Schedule">
            <Form.Item name="payment_schedule" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Status">
            <Form.Item name="status" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Credit Limit">
            <Form.Item name="credit_limit" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Discount">
            <Form.Item name="discount" rules={[]}><Input /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Contacts">
            <Form.List name="contact_list">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(field => (
                    <Space key={field.key} style={{ display: 'flex', marginBottom: 8 }} align="baseline">
                      <Form.Item {...field} name={[field.name, 'contact_name']} rules={[{ required: true, message: 'missing' }]}>
                        <Input placeholder="Name" />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'email']} rules={[{ required: true, message: 'missing' }]}>
                        <Input placeholder="Email" />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'phone_no']} rules={[]}>
                        <Input placeholder="Phone Number" />
                      </Form.Item>
                      <MinusCircleOutlined onClick={() => remove(field.name)} />
                    </Space>
                  ))}
                  <Form.Item>
                    <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                      Add
                    </Button>
                  </Form.Item>
                </>
              )}
            </Form.List>
          </Descriptions.Item>
          <Descriptions.Item label="Address">
            <Form.Item name={["address", "line_1"]} rules={[{ required: true, message: 'missing' }]}><Input placeholder="Line 1" /></Form.Item>
            <Form.Item name={["address", "line_2"]} rules={[]}><Input placeholder="Line 2 (optional)" /></Form.Item>
            <Form.Item name={["address", "line_3"]} rules={[]}><Input placeholder="Street (optional)" /></Form.Item>
            <Form.Item name={["address", "line_4"]} rules={[]}><Input placeholder="City (optional)" /></Form.Item>
          </Descriptions.Item>
          <Descriptions.Item label="Remarks">
            <Form.Item name="remarks" rules={[{ required: true, message: 'missing' }]}><Input /></Form.Item>
          </Descriptions.Item>
        </Descriptions>
        <br />
        <Button
          type="primary"
          onClick={() => { form.validateFields().then(values => {
            values.registered_at = values.registered_at.utc().format()
            onSubmit(values) 
          })}}
        >{submitBtnText}</Button>
        {
          !!onCancel ? <Button
            type="primary"
            onClick={() => {
              onCancel()
            }}
          >Cancel</Button> : null
        }
      </Form>
    </>
  );
}

