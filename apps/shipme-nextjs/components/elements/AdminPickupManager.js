import { useState } from "react";
import { Button, DatePicker, Modal, Popconfirm, Space, Tag, TimePicker, message } from "antd";
import moment from "moment-timezone";
import dayjs from "dayjs";
import { shipmentOrderService } from "../../services/shipment.order.service";
import { getTimezoneByCountry } from "../../utils/timezone";
import { getPickupRule, PICKUP_STATUS_DISPLAY } from "../../utils/pickup";

const MANAGEABLE_PARTNERS = ["fedex", "ups", "dhl"]

// orders submitted before pickup_booking existed have only prn / pickup_resp
function getBooking(order) {
  if (order?.pickup_booking?.status) return order.pickup_booking
  if (!order?.pickup?.is_needed || !order?.track_no) return null

  const prn = order.prn || order.pickup_resp?.PickupCreationResponse?.PRN
  return {
    status: prn ? "scheduled" : "failed",
    prn: prn,
    pickup_date: order.pickup.pickup_date,
    ready_time: order.pickup.ready_time,
    close_time: order.pickup.close_time,
    is_legacy: true,
  }
}

function formatPickupTime(booking) {
  if (!booking?.pickup_date) return "N/A"
  const date = moment(booking.pickup_date, "YYYYMMDD").format("YYYY-MM-DD")
  const ready = booking.ready_time ? moment(booking.ready_time, "HHmm").format("HH:mm") : "?"
  const close = booking.close_time ? moment(booking.close_time, "HHmm").format("HH:mm") : "?"
  return `${date} ${ready} - ${close}`
}

export default function AdminPickupManager({ order, onUpdated }) {
  const [isCancelling, setIsCancelling] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const partner = order?.credential_rating?.credential?.partner
  const booking = getBooking(order)
  if (!booking) return null

  const isManageable = MANAGEABLE_PARTNERS.includes(partner) && order.status == "reviewed" && order.review_result == "approved"
  const statusDisplay = PICKUP_STATUS_DISPLAY[booking.status] || { label: booking.status, color: "default" }
  const timezone = getTimezoneByCountry(order.pickup?.shipper_country_a2 || order.shipper_country_a2, order.pickup?.shipper_spcode || order.shipper_spcode)

  const cancel = async () => {
    setIsCancelling(true)
    try {
      const resp = await shipmentOrderService.cancelPickup(order.id)
      if (resp?.pickup_booking) {
        message.success("Pickup cancelled")
        onUpdated?.()
      }
    } finally {
      setIsCancelling(false)
    }
  }

  return <>
    <div className="row">
      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Pickup Status</label>
        <p>
          <Tag color={statusDisplay.color}>{statusDisplay.label}</Tag>          {booking.prn ? <span>{booking.prn}</span> : null}
        </p>
      </div>
      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Pickup Time ({timezone})</label>
        <p>{formatPickupTime(booking)}</p>
      </div>
      <div className="col-xxl-4 col-xl-4 col-lg-4 mb-3">
        <label className="form-label">Pickup Action</label>
        <p>
          {!isManageable ? <span className="text-muted">Not available for this order</span> : <Space>
            {booking.status == "scheduled" ? <Popconfirm
              title="Cancel this pickup with the carrier?"
              okText="Cancel pickup"
              cancelText="Keep"
              onConfirm={cancel}
            >
              <Button danger loading={isCancelling}>Cancel Pickup</Button>
            </Popconfirm> : null}
            {["failed", "cancelled"].includes(booking.status) ? <Button type="primary" onClick={() => setIsModalOpen(true)}>Schedule Pickup Again</Button> : null}
          </Space>}
        </p>
      </div>
      {booking.error ? <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
        <a className="text-danger">ERROR (Pickup): {`${booking.error}`}</a>
      </div> : null}
      {booking.history?.length ? <div className="col-xxl-12 col-xl-12 col-lg-12 mb-3">
        <label className="form-label">Pickup History</label>
        {booking.history.map((entry, i) => <div key={i} className="text-muted">
          {moment(entry.at).format("YYYY-MM-DD HH:mm")} {entry.action} {entry.result}
          {entry.prn ? ` (${entry.prn})` : ""}          {entry.error ? ` - ${entry.error}` : ""}
        </div>)}
      </div> : null}
    </div>

    <ReschedulePickupModal
      open={isModalOpen}
      order={order}
      timezone={timezone}
      onClose={() => setIsModalOpen(false)}
      onScheduled={() => {
        setIsModalOpen(false)
        onUpdated?.()
      }}
    />
  </>
}

function ReschedulePickupModal({ open, order, timezone, onClose, onScheduled }) {
  const rule = getPickupRule(order.vendor)
  const [date, setDate] = useState(null)
  const [readyTime, setReadyTime] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const now = moment.tz(timezone)
  const today = now.format("YYYY-MM-DD")
  const lastDate = now.clone().add(rule.maxDaysAhead, "days").format("YYYY-MM-DD")
  const closeTime = readyTime ? readyTime.add(rule.windowMinutes, "minute") : null

  const submit = async () => {
    if (!date || !readyTime) {
      message.error("Pick a date and ready time")
      return
    }
    const readyAt = moment.tz(`${date.format("YYYYMMDD")}${readyTime.format("HHmm")}`, "YYYYMMDDHHmm", timezone)
    if (readyAt.isBefore(moment.tz(timezone))) {
      message.error("Ready time is in the past")
      return
    }
    if (!closeTime.isSame(readyTime, "day")) {
      message.error("Pickup window must end before midnight, pick an earlier ready time")
      return
    }

    setIsSubmitting(true)
    try {
      const resp = await shipmentOrderService.reschedulePickup(order.id, {
        pickupDate: date.format("YYYYMMDD"),
        readyTime: readyTime.format("HHmm"),
        // same as the order form: 1 minute early so a window ending at midnight stays on the same day
        closeTime: closeTime.subtract(1, "minute").format("HHmm"),
      })
      if (resp?.pickup_booking) {
        message.success(`Pickup scheduled: ${resp.pickup_booking.prn}`)
        onScheduled()
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return <Modal
    title="Schedule Pickup Again"
    open={open}
    okText="Schedule"
    confirmLoading={isSubmitting}
    onOk={submit}
    onCancel={onClose}
    destroyOnClose
  >
    <p>Uses the order's pickup address and packages. Times are in the shipper's local time ({timezone}).</p>
    <Space direction="vertical">
      <DatePicker
        value={date}
        onChange={setDate}
        disabledDate={(d) => !d || d.format("YYYY-MM-DD") < today || d.format("YYYY-MM-DD") > lastDate}
        allowClear={false}
      />
      <Space>
        <TimePicker
          value={readyTime}
          onChange={setReadyTime}
          minuteStep={15}
          format="HH:mm"
          placeholder="Ready time"
        />
        <span>to {closeTime ? closeTime.format("HH:mm") : "--:--"} ({rule.windowMinutes / 60} hour window)</span>
      </Space>
    </Space>
  </Modal>
}
