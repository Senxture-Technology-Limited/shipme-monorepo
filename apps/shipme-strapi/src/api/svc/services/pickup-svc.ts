import moment from "moment-timezone";
import { ORDER_STATUS, PARTNER, PARTNER_VERSION, PICKUP_STATUS, VENDOR } from "../../../helpers/constants";
import { ShipmentOrderResult } from "../../../helpers/model";
import { getTimezoneByCountry } from "../../../helpers/utils";
import { getPartner } from "../../../partner/partner";
import CredentialDAO from "../../dao/services/CredentialDAO";
import shipmentOrderDao from "../../dao/services/shipment-order-dao";
import shipmentOrderDetailDao from "../../dao/services/shipment-order-detail-dao";

// keep in sync with shipme-nextjs utils/pickup.js
export const PICKUP_RULES = {
  [VENDOR.FEDEX]: { windowMinutes: 120, maxDaysAhead: 1 },
  [VENDOR.DHL]: { windowMinutes: 60, maxDaysAhead: 2 },
  [VENDOR.UPS]: { windowMinutes: 360, maxDaysAhead: 2 },
}

const MANAGEABLE_PARTNERS = [PARTNER.FEDEX, PARTNER.UPS, PARTNER.DHL]

export default {
  buildInitialBooking,
  getBooking,
  cancelPickup,
  cancelPickupForDeletedOrder,
  reschedulePickup,
  validatePickupTime,
}

async function buildInitialBooking({ credential, order, result }: { credential: any, order: any, result: ShipmentOrderResult }) {
  if (!order?.pickup?.is_needed) return null
  if (!MANAGEABLE_PARTNERS.includes(credential?.partner)) return null

  const pickupCredential = await resolvePickupCredential(order.vendor, credential)
  const prn = result?.pickup?.prn || result?.prn
  const entry = historyEntry({ action: "book", prn, error: prn ? null : getInitialError(result), userId: null })
  return {
    status: prn ? PICKUP_STATUS.SCHEDULED : PICKUP_STATUS.FAILED,
    prn: prn || null,
    ref: result?.pickup?.ref || null,
    credential_id: pickupCredential?.id || null,
    pickup_date: order.pickup.pickup_date,
    ready_time: order.pickup.ready_time,
    close_time: order.pickup.close_time,
    error: entry.error,
    history: [entry],
  }
}

// Orders submitted before pickup_booking existed are derived from prn / pickup_resp.
async function getBooking(order: any) {
  if (order?.pickup_booking?.status) return order.pickup_booking
  if (!order?.pickup?.is_needed || !order?.track_no) return null

  let prn = order.prn
  if (!prn && order.vendor == VENDOR.UPS) {
    const detail = await shipmentOrderDetailDao.get({ filter: { order_id: order.order_id } })
    prn = detail?.pickup_resp?.PickupCreationResponse?.PRN
  }
  return {
    status: prn ? PICKUP_STATUS.SCHEDULED : PICKUP_STATUS.FAILED,
    prn: prn || null,
    ref: order.vendor == VENDOR.FEDEX ? parseLegacyFedexRef(prn, order.pickup) : null,
    pickup_date: order.pickup.pickup_date,
    ready_time: order.pickup.ready_time,
    close_time: order.pickup.close_time,
    is_legacy: true,
    history: [],
  }
}

async function cancelPickup({ order, userId, reason }: { order: any, userId: string, reason?: string }) {
  const credential = await getManageableCredential(order)
  const booking = await getBooking(order)
  if (booking?.status != PICKUP_STATUS.SCHEDULED) throw new Error("This order has no scheduled pickup to cancel")

  const pickupCredential = await getBookedCredential(order, booking, credential)
  try {
    await getPartner(order.vendor).cancelPickup({ credential: pickupCredential, order, booking, reason })
  } catch (e) {
    const error = e?.message || `${e}`
    await saveBooking(order, { ...booking, error, history: [...(booking.history || []), historyEntry({ action: "cancel", prn: booking.prn, error, userId })] })
    throw new Error(`Cancel pickup failed: ${error}`)
  }

  return await saveBooking(order, {
    ...booking,
    status: PICKUP_STATUS.CANCELLED,
    error: null,
    history: [...(booking.history || []), historyEntry({ action: "cancel", prn: booking.prn, error: null, userId })],
  }, { prn: null })
}

// Throws when the carrier rejects the cancel so the order is not deleted with a courier still booked.
// Pickups we cannot cancel (KLD/K5, UPS without OAuth) are skipped, matching the delete behaviour before pickup cancel existed.
async function cancelPickupForDeletedOrder({ order, userId }: { order: any, userId: string }) {
  const booking = await getBooking(order)
  if (booking?.status != PICKUP_STATUS.SCHEDULED) return null

  const credentialId = order.credential_rating?.credential?.id
  const credential = credentialId ? await CredentialDAO.getById({ id: credentialId }) : null
  if (!MANAGEABLE_PARTNERS.includes(credential?.partner) || !getPartner(order.vendor)?.isPickupManageable()) return null

  const pickupCredential = await getBookedCredential(order, booking, credential)
  if (order.vendor == VENDOR.UPS && pickupCredential?.partner_version != PARTNER_VERSION.UPS.V2_OAUTH) return null

  return await cancelPickup({ order, userId, reason: "Order deleted" })
}

async function reschedulePickup({ order, userId, pickupDate, readyTime, closeTime }: { order: any, userId: string, pickupDate: string, readyTime: string, closeTime: string }) {
  const credential = await getManageableCredential(order)
  const booking = await getBooking(order)
  if (!booking) throw new Error("This order did not request a pickup")
  if (booking.status == PICKUP_STATUS.SCHEDULED) throw new Error("This order already has a scheduled pickup, cancel it first")

  const pickup = { ...order.pickup, pickup_date: pickupDate, ready_time: readyTime, close_time: closeTime }
  validatePickupTime({ vendor: order.vendor, pickup })

  const pickupCredential = await resolvePickupCredential(order.vendor, credential)
  let result
  try {
    result = await getPartner(order.vendor).bookPickup({ credential: pickupCredential, order: { ...order, pickup } })
  } catch (e) {
    const error = e?.message || `${e}`
    await saveBooking(order, {
      ...booking,
      status: PICKUP_STATUS.FAILED,
      error,
      history: [...(booking.history || []), historyEntry({ action: "book", prn: null, error, userId })],
    })
    throw new Error(`Schedule pickup failed: ${error}`)
  }

  return await saveBooking(order, {
    status: PICKUP_STATUS.SCHEDULED,
    prn: result.prn,
    ref: result.ref || null,
    credential_id: pickupCredential.id,
    pickup_date: pickupDate,
    ready_time: readyTime,
    close_time: closeTime,
    error: null,
    history: [...(booking.history || []), historyEntry({ action: "book", prn: result.prn, error: null, userId })],
  }, { pickup, prn: result.prn })
}

// pickupDate YYYYMMDD, readyTime / closeTime HHmm, all in the shipper's local time
function validatePickupTime({ vendor, pickup, now }: { vendor: string, pickup: any, now?: moment.Moment }) {
  const rule = PICKUP_RULES[vendor]
  if (!rule) throw new Error(`Pickup rules are not defined for ${vendor}`)

  const timezone = getTimezoneByCountry(pickup.shipper_country_a2, pickup.shipper_spcode)
  const readyAt = moment.tz(`${pickup.pickup_date}${pickup.ready_time}`, "YYYYMMDDHHmm", true, timezone)
  const closeAt = moment.tz(`${pickup.pickup_date}${pickup.close_time}`, "YYYYMMDDHHmm", true, timezone)
  if (!readyAt.isValid() || !closeAt.isValid()) throw new Error("Pickup date or time is not valid")

  const current = (now || moment()).clone().tz(timezone)
  if (readyAt.isBefore(current)) throw new Error("Pickup ready time is in the past")

  const lastDate = current.clone().startOf("day").add(rule.maxDaysAhead, "days")
  if (readyAt.clone().startOf("day").isAfter(lastDate)) throw new Error(`${vendor.toUpperCase()} pickup can be booked at most ${rule.maxDaysAhead} day(s) ahead`)

  // the form stores close time 1 minute early so a window ending at midnight stays on the same day
  if (closeAt.diff(readyAt, "minutes") < rule.windowMinutes - 1) {
    throw new Error(`${vendor.toUpperCase()} pickup window must be at least ${rule.windowMinutes / 60} hour(s)`)
  }
}

/* Internal */

async function getManageableCredential(order: any) {
  if (order?.status != ORDER_STATUS.REVIEWED || order?.review_result != "approved" || !order?.track_no) {
    throw new Error("Pickup can only be managed for submitted orders")
  }
  const credentialId = order.credential_rating?.credential?.id
  const credential = credentialId ? await CredentialDAO.getById({ id: credentialId }) : null
  if (!credential) throw new Error("Order credential not found")
  if (!MANAGEABLE_PARTNERS.includes(credential.partner) || !getPartner(order.vendor)?.isPickupManageable()) {
    throw new Error(`Pickup for ${`${credential.partner}`.toUpperCase()} orders cannot be managed here`)
  }
  return credential
}

// FedEx and UPS book with the credential's pickup account when set; DHL books inside the shipment with the shipping account.
async function resolvePickupCredential(vendor: string, credential: any) {
  if (vendor == VENDOR.DHL) return credential
  const pickupCredentialId = credential?.details?.pickup?.credential_id
  const pickupCredential = pickupCredentialId ? await CredentialDAO.getById({ id: pickupCredentialId }) : null
  if (!pickupCredential || !!pickupCredential.blocked) return credential
  return pickupCredential
}

async function getBookedCredential(order: any, booking: any, credential: any) {
  const booked = booking?.credential_id ? await CredentialDAO.getById({ id: booking.credential_id }) : null
  return booked || await resolvePickupCredential(order.vendor, credential)
}

// legacy FedEx prn is location + confirmation code, e.g. "LOSA1234"
function parseLegacyFedexRef(prn: string, pickup: any) {
  const match = `${prn || ""}`.match(/^([A-Z]{4})(\d+)$/)
  if (!match || !pickup?.pickup_date) return null
  return { location: match[1], confirmation_code: match[2], scheduled_date: moment(pickup.pickup_date, "YYYYMMDD").format("YYYY-MM-DD") }
}

function getInitialError(result: ShipmentOrderResult) {
  return result?.pickupError || "Carrier did not return a pickup request number"
}

function historyEntry({ action, prn, error, userId }: { action: string, prn: string, error: string, userId: string }) {
  return { action, result: error ? "failed" : "success", prn: prn || null, error: error || null, by: userId, at: new Date().toISOString() }
}

async function saveBooking(order: any, booking: any, extra: any = {}) {
  await shipmentOrderDao.updateById({ id: order.id, data: { pickup_booking: booking, ...extra } })
  return booking
}
