import ups from "./ups/ups";
import dhl from "./dhl/dhl";
import fedex from "./fedex/fedex";
import { RatingReq } from "../helpers/request";
import { Channel, CredentialRating, LocationResult, LocationReq, ShipmentOrderDocument, ShipmentOrderResult, TrackResult } from '../helpers/model';
import { ERRORS, ResultError, VENDOR } from "../helpers/constants";
import kld from "./kld/kld";
import { VendorFuelSurchargeVO } from "../models/vo";
import k5 from "./k5/k5";
import credentialDao from "../api/dao/services/credential-dao";
import sendgrid from "../api/sendgrid/services/sendgrid";
import { authFailureReason, isAuthFailure } from "../helpers/auth-error";

// block the credential and send the existing blocked email.
export async function blockCredential(credential, reason: string) {
  if (!credential?.id || credential.blocked) return
  await credentialDao.updateById({ id: credential.id, data: { blocked: true } })
  credential.blocked = true
  try {
    await sendgrid.sendCredentialBlockedEmail({ credential: credential, reason: reason })
  } catch (e) {
    console.error("send credential blocked email", credential?.id, e)
  }
}

class Partner {
  partner: PartnerInterface

  constructor(partner: PartnerInterface) {
    this.partner = partner
  }

  async quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    try {
      return await this.partner.quote({ credential, req })
    } catch (e) {
      // auth failure blocks this credential only. The quote continues with the others.
      if (isAuthFailure(e)) {
        await blockCredential(credential, authFailureReason(e))
        return []
      }
      throw e
    }
  }
  // a failed spot quote must never block the credential or fail the order, the normal rate is used instead.
  async spotQuote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    if (!this.partner.spotQuote) return []
    try {
      return await this.partner.spotQuote({ credential, req })
    } catch (e) {
      console.error("spot quote", credential?.id, e?.response?.data || e)
      return []
    }
  }
  async voidShipment({ credential, order }) {
    if (!this.partner.voidShipment) {
      throw new Error("This carrier does not support shipment cancellation")
    }
    try {
      return await this.partner.voidShipment({ credential, order })
    } catch (e) {
      if (isAuthFailure(e)) {
        await blockCredential(credential, authFailureReason(e))
        throw new Error(ERRORS.CREDENTIAL_JUST_BLOCKED.message)
      }
      throw e
    }
  }
  async submitOrder({ credential, channel, order }): Promise<ShipmentOrderResult> {
    try {
      return await this.partner.submitOrder({ credential, channel, order })
    } catch (e) {
      // approve/submit. Block, email, then let the order retry once.
      if (isAuthFailure(e)) {
        await blockCredential(credential, authFailureReason(e))
        throw new Error(ERRORS.CREDENTIAL_JUST_BLOCKED.message)
      }
      throw e
    }
  }
  async uploadShipmentDocuments(params: { order: any, detail?: any }): Promise<ShipmentOrderDocument[] | null> {
    if (!this.partner.uploadShipmentDocuments) return null
    return await this.partner.uploadShipmentDocuments(params)
  }
  async schedulePickup(credential, pickup, order, orderId, orderDetailId) {
    try {
      return await this.partner.schedulePickup(credential, pickup, order, orderId, orderDetailId)
    } catch (e) {
      //same block + email as submit. Pickup does not retry.
      if (isAuthFailure(e)) {
        await blockCredential(credential, authFailureReason(e))
        throw new Error(ERRORS.CREDENTIAL_JUST_BLOCKED.message)
      }
    }
  }

  async handleCredential(params: { credential: any }): Promise<void> {
    return await this.partner.handleCredential(params)
  }

  async listChannel({ credential }): Promise<Channel[]> {
    return await this.partner.listChannel({ credential })
  }

  async listLocation({ location }: { location: LocationReq }): Promise<LocationResult[]> {
    return await this.partner.listLocation({ location })
  }

  isSupported(req: RatingReq): boolean {
    return this.partner.isSupported(req)
  }
}

interface PartnerInterface {
  quote({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
  spotQuote?({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]>
  voidShipment?({ credential, order }): Promise<any>
  submitOrder({ credential, channel, order }): Promise<ShipmentOrderResult>
  uploadShipmentDocuments(params: { order: any, detail?: any }): Promise<ShipmentOrderDocument[] | null>
  schedulePickup(credential, pickup, order, orderId, orderDetailId)

  handleCredential(params: { credential: any }): Promise<void>

  listChannel({ credential }): Promise<Channel[]>
  listLocation(params: { location: LocationReq }): Promise<LocationResult[]>
  isSupported(req: RatingReq): boolean
}

interface PartnerMap {
  [partnerId: string]: Partner;
}
let PARTNER_MAP: PartnerMap = {
  ups: new Partner(ups()),
  dhl: new Partner(dhl()),
  fedex: new Partner(fedex()),
  kld: new Partner(kld()),
  k5: new Partner(k5()),
}

export function getPartner(partnerId): Partner {
  return PARTNER_MAP[partnerId]
  // TODO : handle no such partner
}

interface Vendor {
  track({ credential, trackNo }): Promise<[TrackResult, ResultError]>
  fetchFuelSurchargeList(): Promise<VendorFuelSurchargeVO[]>
}

export function getVendor(vendor): Vendor {
  switch (vendor) {
    case VENDOR.UPS:
      return ups();
    case VENDOR.DHL:
      return dhl();
    case VENDOR.FEDEX:
      return fedex();
  }

  // TODO : handle no such vendor
}