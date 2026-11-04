import { useEffect, useState } from "react";
import { Button, Form, InputNumber, message, theme } from "antd";
import BigNumber from "bignumber.js";
import discountClient from "../../helpers/discount-client";

export default function CustomerQuotationPercentageForm({ customer, assignment, onChanged }) {
  const { token } = theme.useToken();
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    form.setFieldsValue({
      percentage: assignment ? new BigNumber(assignment.discount).times(100).toNumber() : null,
    })
  }, [assignment])

  const save = async () => {
    const { percentage } = await form.validateFields()
    const currentPercentage = assignment ? new BigNumber(assignment.discount).times(100) : new BigNumber(0)
    if (currentPercentage.isEqualTo(percentage)) {
      message.info("Quotation percentage is unchanged")
      return
    }
    setSaving(true)
    try {
      if (assignment) {
        const resp = await discountClient.unassignDiscount({ id: assignment.id }, 'admin')
        if (!resp?.data) return
      }
      if (Number(percentage) > 0) {
        const resp = await discountClient.assignQuotationPercentageToCustomer({
          customerAcctNo: customer.acct_no,
          percentage: percentage,
        }, 'admin')
        if (!resp?.data) return
        message.success("Quotation percentage saved")
      } else if (assignment) {
        message.success("Quotation percentage removed")
      }
    } finally {
      setSaving(false)
      onChanged()
    }
  }

  return (
    <Form
      form={form}
      style={{
        maxWidth: 'none',
        background: token.colorFillAlter,
        borderRadius: token.borderRadiusLG,
        padding: 24,
      }}
    >
      <div className="row">
        <div className="col-xxl-3 col-xl-3 col-md-6 mb-3">
          <Form.Item
            name="percentage"
            label="Quotation (%)"
            extra="Used when the customer's rate card has no matching rate. Price = cheapest credential rating x (1 + %). Enter 0 to remove."
            rules={[{ required: true, message: 'This field is required!' }]}
          >
            <InputNumber min={0} precision={2} />
          </Form.Item>
        </div>
        <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
          <Button type="primary" loading={saving} onClick={save}>Save</Button>
        </div>
      </div>
    </Form>
  );
}
