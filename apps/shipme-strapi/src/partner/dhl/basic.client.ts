import axios from 'axios';
import moment from 'moment-timezone';
import { countries } from 'countries-list';
import BigNumber from 'bignumber.js';

import { RatingReq } from "../../helpers/request";
import { DHL_SERVICE_CODE, PARTNER, PARTNER_VERSION, ResultError, SIGNATURE_TYPE, SOURCE_TYPE, VENDOR, ERRORS, ORDER_STATUS, TND_PAY_BY, TRACKING_STATUS, DHL_TRACKING_STATUS, SOURCE, ADDITIONAL_SERVICE } from '../../helpers/constants';
import { CredentialRating, PickupResult, ShipmentOrderDocument, ShipmentOrderResult, TrackResult } from '../../helpers/model';
import { isSuccessStatus, PickupHttpResponse, sendPickupRequest } from '../pickup-request';
import PartnerRequestResponseDAO from '../../api/dao/services/PartnerRequestResponseDAO';
import uploader from '../../helpers/uploader';
import ShipmentOrderDAO from '../../api/dao/services/ShipmentOrderDAO';
import FileSvc from '../../api/svc/services/FileSvc';
import measureUnitSvc from '../../api/svc/services/measure-unit-svc';
import { AuthError, isAuthFailure } from '../../helpers/auth-error';
import { getTimezoneByCountry } from '../../helpers/utils';

const WEIGHT_UNITS = new Map<string, string>([
  ["metric", "KG"],
  ["imperial", "LBS"],
])

async function uploadShipmentDocuments({ order }): Promise<ShipmentOrderDocument[]> {
  const existing = order?.document_list || []
  const records = await PartnerRequestResponseDAO.findRecent({
    partner: PARTNER.DHL,
    source: SOURCE.ORDER,
    source_type: SOURCE_TYPE.ORDER,
    source_id: order.order_id,
  })
  const documents = (records || [])
    .map((record) => record?.response?.data?.documents || [])
    .find((list) => list.length > 0)
  if (!documents) return existing

  const missing = documents.filter((document) => {
    const type = document?.typeCode?.toLowerCase() || document?.type
    return !!type && !hasUploadedFile(existing, type) && !!(document?.content || document?.file?.id)
  })
  if (missing.length === 0) return existing

  const uploaded = await Promise.all(missing.map(async (document): Promise<ShipmentOrderDocument> => {
    const type = (document.typeCode || document.type || '').toLowerCase()
    const format = (document.imageFormat || document.format || '').toLowerCase()
    if (document.file?.id) return { type, format, file: document.file }
    const file = await uploader.uploadBase64Txt(document.content)
    return { type, format, file }
  }))
  const missingTypes = new Set(uploaded.map((document) => document.type))
  const kept = existing.filter((document) => !missingTypes.has(document?.type))
  return [...kept, ...uploaded]
}

function hasUploadedFile(documentList, type) {
  return (documentList || []).some((document) => document?.type === type && document?.file?.id)
}

export default {
  uploadShipmentDocuments,
  voidShipment,
  async rating({ credential, req }: { credential: any, req: RatingReq }): Promise<CredentialRating[]> {
    const url = strapi.config.get('url.dhl.rating.v1_basic', '')
    let valueAddedServiceList = []

    const signatureServiceCode = getSignatureServiceCode(req?.signature_type)
    if (!!signatureServiceCode) valueAddedServiceList.push({ serviceCode: signatureServiceCode })

    // Lithium Cells
    if (req?.additional?.pi966?.is_required) {
      valueAddedServiceList.push({ serviceCode: DHL_SERVICE_CODE.PI966_SECTION_II })
    }
    if (req?.additional?.pi967?.is_required) {
      valueAddedServiceList.push({ serviceCode: DHL_SERVICE_CODE.PI967_SECTION_II })
    }

    if (req?.tax_and_duty?.pay_by == "shipper") valueAddedServiceList.push({ serviceCode: DHL_SERVICE_CODE.TAX_AND_DUTY_PAID_BY_SHIPPER })
    if (!!req?.to?.is_residential) valueAddedServiceList.push({ serviceCode: DHL_SERVICE_CODE.RESIDENTIAL_DELIVERY })

    let monetaryAmount = [];
    if (req?.declared_val > 0) {
      monetaryAmount.push({ "typeCode": "declaredValue", "value": req.declared_val, "currency": "HKD" })
      valueAddedServiceList.push({ "serviceCode": "WO", "localServiceCode": "WO" })
    }

    const plannedShippingDateAndTime = buildPlannedShippingDateAndTime(req?.from?.country_a2, req?.from?.sp_code)
    let reqBody = {
      "customerDetails": {
        "shipperDetails": {
          "postalCode": req?.from?.postal_code,
          "cityName": req?.from?.city ? req?.from?.city : req?.from?.country_a2,
          "countryCode": req?.from?.country_a2,
        },
        "receiverDetails": {
          "postalCode": req?.to?.postal_code,
          "cityName": req?.to?.city ? req?.to?.city : req?.to?.country_a2,
          "countryCode": req?.to?.country_a2,
        }
      },
      "accounts": [{ "typeCode": "shipper", "number": credential.account_no }],
      "productsAndServices": [
        {
          "productCode": req.service,
          "localProductCode": req.service,
          "valueAddedServices": valueAddedServiceList,
        }
      ],
      "payerCountryCode": "HK",
      "plannedShippingDateAndTime": plannedShippingDateAndTime,
      "unitOfMeasurement": "metric",
      "isCustomsDeclarable": true, // TODO: TBC
      "getAdditionalInformation": [{ "typeCode": "allValueAddedServices", "isRequested": true }], // TODO: TBC
      "productTypeCode": "all", // TODO: TBC
      "packages": req.package_list.flatMap(pkg => {
        return Array.from({ length: pkg.quantity }, () => ({
          "weight": pkg.weight,
          "dimensions": {
            "length": pkg.length,
            "width": pkg.width,
            "height": pkg.height,
          }
        }))
      }
      ),
      "monetaryAmount": monetaryAmount,
    }

    try {
      const resp = await post({ credential: credential, url: url, reqBody: reqBody })
      if (resp?.status != 200 && resp?.response?.status != 200) {
        throw resp
      }

      let products = resp.data?.products;
      if (!products) {
        return null
      }

      let rate = products[0];
      let totalCharges = rate.totalPrice.find(price => price.currencyType == "BILLC");
      let breakdown = rate.detailedPriceBreakdown.find(breakdown => breakdown.currencyType == "BILLC").breakdown;
      let billingWeight = Math.max(rate.weight.provided, rate.weight.volumetric)
      let billingWeightUnit = rate.weight.unitOfMeasurement
      let estimatedTintFrom = rate.deliveryCapabilities?.totalTransitDays || 0
      let estimatedTintTo = estimatedTintFrom + (rate.deliveryCapabilities?.deliveryAdditionalDays || 0)
      let estimatedTintDate = moment(rate.deliveryCapabilities?.estimatedDeliveryDateAndTime).format('YYYY-MM-DD')

      let itemizedCharges = rate.ItemizedCharges;
      itemizedCharges = itemizedCharges ? itemizedCharges : [];

      let items = []
      breakdown.forEach((charge) => {
        if (charge.price) {
          items.push({
            "code": charge.serviceCode,
            "item": charge.name,
            "currency": totalCharges.priceCurrency,
            "amount": charge.price,
          })
        }
      })

      let result = {
        "credential": credential,
        "rate": {
          "total": {
            "currency": "",
            "amount": -1,
            "negotiatedAmount": totalCharges.price,
            "negotiatedCurrency": totalCharges.priceCurrency,
          },
          "items": items,
        },
        "billing": {
          "weight": billingWeight,
          "weightUnit": WEIGHT_UNITS.has(billingWeightUnit) ? WEIGHT_UNITS.get(billingWeightUnit) : billingWeightUnit,
        },
        rateAmount: totalCharges.price,
        rateCurrency: totalCharges.priceCurrency,
        tint: {
          daysFrom: estimatedTintFrom,
          daysTo: estimatedTintTo,
          date: estimatedTintDate,
        },
        now: new Date(),
      }

      return [result];
    } catch (e) {
      if (e?.response?.status === 400) {
        let message = e?.response?.data?.detail?.split(": ")?.slice(1)?.join(": ")
        if (!message) {
          message = e?.response?.data?.reasons?.map(reason => reason.msg)?.join(", ")
        }
        throw message || e
      }
      throw e
    }
  },
  async submitOrder({ credential, order }: { credential: any, order: any }): Promise<ShipmentOrderResult> {
    const url = await getUrl('/shipments')

    let shipper_phone_extension = order.shipper_phone_country_code || ""
    let receiver_phone_extension = order.receiver_phone_country_code || ""

    // Handle Address
    let shipperAddress = {
      cityName: order.shipper_city || order.shipper_country_a2,
      countryCode: order.shipper_country_a2,
      postalCode: !!order.shipper_postcode ? order.shipper_postcode : "0000",
    }
    const shipperAddressList = [order.shipper_addr, order.shipper_addr_2, order.shipper_street]
    shipperAddressList.filter(line => !!line).forEach((line, i) => {
      if (i == 0) shipperAddress["addressLine1"] = line
      if (i == 1) shipperAddress["addressLine2"] = line
      if (i == 2) shipperAddress["addressLine3"] = line
    });
    let shipperContact = { companyName: order.shipper_company_name || credential.display_name, fullName: order.shipper_name }
    if (!!order.shipper_email) shipperContact["email"] = order.shipper_email
    if (!!order.shipper_phone_no) {
      const phone = `${shipper_phone_extension}${order.shipper_phone_no}`
      shipperContact["phone"] = phone
      shipperContact["mobilePhone"] = phone
    }

    let receiverAddress = {
      cityName: order.receiver_city || order.receiver_country_a2,
      countryCode: order.receiver_country_a2,
      postalCode: !!order.receiver_postcode ? order.receiver_postcode : "0000",
    }
    const receiverAddressList = [order.receiver_addr, order.receiver_addr_2, order.receiver_street]
    receiverAddressList.filter(line => !!line).forEach((line, i) => {
      if (i == 0) receiverAddress["addressLine1"] = line
      if (i == 1) receiverAddress["addressLine2"] = line
      if (i == 2) receiverAddress["addressLine3"] = line
    })
    let receiverContact = { companyName: order.receiver_company_name, fullName: order.receiver_name }
    if (!!order.receiver_email) receiverContact["email"] = order.receiver_email
    if (!!order.receiver_phone_no) {
      const phone = `${receiver_phone_extension}${order.receiver_phone_no}`
      receiverContact["phone"] = phone
      receiverContact["mobilePhone"] = phone
    }

    // Handle packages
    const packageList = buildPackageList(order)

    // Handle value added services
    let accountList = [{ "typeCode": "shipper", "number": credential.account_no }]
    let valueAddedServiceList = []

    valueAddedServiceList.push({
      serviceCode: DHL_SERVICE_CODE.FUEL_SURCHARGE,
      dangerousGoods: [{
        "contentId": DHL_SERVICE_CODE.FUEL_SURCHARGE,
        "customDescription": `Content: ${order?.spec_good_desc}`
      }]
    })

    switch (order.signature_type) {
      case SIGNATURE_TYPE.NOT_REQUIRED:
        break;
      default:
        valueAddedServiceList.push({
          serviceCode: getSignatureServiceCode(order.signature_type),
          dangerousGoods: [{
            "contentId": DHL_SERVICE_CODE.NO_SIGNATURE_REQUIRED,
            "customDescription": `Content: ${order?.spec_good_desc}`
          }]
        })
    }


    if (!!order.receiver_is_residential) valueAddedServiceList.push({ serviceCode: DHL_SERVICE_CODE.RESIDENTIAL_DELIVERY })

    // Lithium Cells
    if (order?.additional?.pi966?.is_required) {
      const description = `${order?.additional?.pi966?.packages} package LITHIUM ION BATTERIES IN COMPLIANCE WITH SECTION II OF PI 966`
      valueAddedServiceList.push({
        serviceCode: DHL_SERVICE_CODE.PI966_SECTION_II,
        dangerousGoods: [{ "contentId": DHL_SERVICE_CODE.PI966_SECTION_II, "customDescription": description }]
      })
    }
    if (order?.additional?.pi967?.is_required) {
      const description = `${order?.additional?.pi967?.packages} packages LITHIUM ION BATTERIES IN COMPLIANCE WITH SECTION II OF PI 967`
      valueAddedServiceList.push({
        serviceCode: DHL_SERVICE_CODE.PI967_SECTION_II,
        dangerousGoods: [{ "contentId": DHL_SERVICE_CODE.PI967_SECTION_II, "customDescription": description }]
      })
    }

    // Handle Tax & Duty
    const tnd_pay_by = order.tax_and_duty?.pay_by?.trim()
    let tnd_pay_by_acct = order.tax_and_duty?.pay_by_acct?.trim()
    let incoterm = "DDU"
    if (!!tnd_pay_by_acct && tnd_pay_by_acct != "") accountList.push({ typeCode: "duties-taxes", number: tnd_pay_by_acct })
    switch (tnd_pay_by) {
      case TND_PAY_BY.SHIPPER:
        valueAddedServiceList.push({ serviceCode: DHL_SERVICE_CODE.TAX_AND_DUTY_PAID_BY_SHIPPER })
        incoterm = "DDP"
        break;
      case TND_PAY_BY.CONSIGNEE:
        incoterm = "DDU"
        break;
      case TND_PAY_BY.THIRD_PARTY:
        break;
    }

    // TODO: declared value

    // Handle pickup
    let pickupReq: any = { "isRequested": false }
    if (!!order.pickup?.is_needed) {
      const pickup = order.pickup
      pickupReq = {
        "isRequested": true,
        "closeTime": normalizeCloseTime(pickup.close_time),
        "location": pickup.pickup_point,
        "pickupDetails": buildPickupDetails(credential, order),
      }
      const specialInstructions = buildSpecialInstructions(pickup)
      if (specialInstructions) pickupReq.specialInstructions = specialInstructions
    }

    // TODO: handle direct delivery

    let invoiceItemList = []
    let declaredValue = new BigNumber(0)
    for (let product of (order.invoice?.products || [])) {
      declaredValue = declaredValue.plus(product.unit_value)
      let item = {
        "number": invoiceItemList.length + 1,
        "description": product.desc,
        "price": product.unit_value,
        "quantity": {
          "value": product.no_of_unit,
          "unitOfMeasurement": product.unit_measurement
        },
        "exportReasonType": "permanent",
        "manufacturerCountry": product.origin_country_a2,
        "weight": {
          "netValue": product.weight,
          "grossValue": product.weight,
        },
      }
      if (!!product.hs_code && product.hs_code != '') {
        item["commodityCodes"] = [{ "typeCode": "outbound", "value": product.hs_code }, { "typeCode": "inbound", "value": product.hs_code }];
      }
      invoiceItemList.push(item)
    }

    const shipmentCountryCode = order.pickup?.shipper_country_a2 || order.shipper_country_a2
    const shipmentStateCode = order.pickup?.shipper_spcode || order.shipper_spcode
    const req = {
      "plannedShippingDateAndTime": buildPlannedShippingDateAndTime(shipmentCountryCode, shipmentStateCode, order.pickup?.is_needed ? order.pickup : null),
      "pickup": pickupReq,
      "productCode": order.service,
      "localProductCode": order.service,
      "getRateEstimates": false,
      "accounts": accountList,
      "customerDetails": {
        "shipperDetails": {
          "postalAddress": shipperAddress,
          "contactInformation": shipperContact,
        },
        "receiverDetails": {
          "postalAddress": receiverAddress,
          "contactInformation": receiverContact,
          "registrationNumbers": [],
        }
      },
      "valueAddedServices": valueAddedServiceList,
      "content": {
        "packages": packageList,
        "isCustomsDeclarable": true,
        "declaredValue": declaredValue.toNumber(),
        "declaredValueCurrency": order.invoice?.ccy,
        "exportDeclaration": {
          "lineItems": invoiceItemList,
          "invoice": {
            "number": order.invoice?.invoice_number || `${moment().unix().toString(36).toUpperCase()}`,
            "date": moment(new Date()).format('YYYY-MM-DD'),
          },
          "packageMarks": "",
          "declarationNotes": [
            {
              "value": "up to three declaration notes"
            }
          ],
          "exportReason": order.invoice?.export_reason,
          "exportReasonType": "permanent",
          "shipmentType": "personal",
          "placeOfIncoterm": receiverAddress.cityName,
        },
        "incoterm": incoterm,
        "unitOfMeasurement": "metric",
        "description": order.spec_good_desc,
      },
      "documentImages": [],
      "outputImageProperties": {
        "printerDPI": 300,
        "encodingFormat": "pdf",
        "imageOptions": [],
        "splitTransportAndWaybillDocLabels": true,
        "allDocumentsInOneImage": false,
        "splitDocumentsByPages": false,
        "splitInvoiceAndReceipt": true,
        "receiptAndLabelsInOneImage": false
      },
      "customerReferences": [],
      "getTransliteratedResponse": false,
      "estimatedDeliveryDate": {
        "isRequested": true,
        "typeCode": "QDDC"
      },
      "getAdditionalInformation": [
        {
          "typeCode": "pickupDetails",
          "isRequested": true
        }
      ],
    }

    req.outputImageProperties.imageOptions.push(
      { "typeCode": "waybillDoc", "templateName": "ARCH_8x4", "isRequested": true, "hideAccountNumber": false, "numberOfCopies": 1 },
      { "typeCode": "label", "templateName": "ECOM26_84_001", "renderDHLLogo": true, "fitLabelsToA4": false }
    )

    // handle commercial invoice
    let documentImageListForLog = []
    switch (order.invoice?.type) {
      case "required":
        req.valueAddedServices.push({ serviceCode: DHL_SERVICE_CODE.PAPERLESS })
        req.outputImageProperties.imageOptions.push({
          "typeCode": "invoice",
          "templateName": "COMMERCIAL_INVOICE_P_10",
          "isRequested": true,
          "invoiceType": "commercial",
          "languageCode": "eng",
          "languageCountryCode": "US"
        })
        break;
      case "self_upload":
        req.valueAddedServices.push({ serviceCode: DHL_SERVICE_CODE.PAPERLESS })
        let fileB64 = await FileSvc.downloadFileB64ById(order.invoice?.upload_file_id)
        req.documentImages.push({ typeCode: "CIN", imageFormat: "PDF", content: fileB64 })
        documentImageListForLog.push({ typeCode: "CIN", imageFormat: "PDF", content: `// masked by file id: ${order.invoice?.upload_file_id}` })
        break;
    }

    // handle vat no.
    if (!!order.invoice?.vat && order.invoice?.vat != "") {
      req.customerDetails.receiverDetails.registrationNumbers.push({
        typeCode: "VAT",
        number: order.invoice.vat,
        issuerCountryCode: order.invoice.vat_country,
      })
    }

    // handle EORI
    if (!!order.invoice?.eori && order.invoice?.eori != "") {
      req.customerDetails.receiverDetails.registrationNumbers.push({
        typeCode: "EOR",
        number: order.invoice.eori,
        issuerCountryCode: order.invoice.eori_country,
      })
    }

    // handle shipper reference number
    if (!!order.shipper_ref_no) {
      req.customerReferences.push({ "value": order.shipper_ref_no })
    }
    req.customerReferences.push(
      { "value": `${order.shipme_acct_no || ""} - ${order.billing_weight}` }
    );

    // Send request to partner
    let partnerRequestResponseDO = await PartnerRequestResponseDAO.create({
      partner: PARTNER.DHL,
      partner_version: PARTNER_VERSION.DHL.V1_BASIC,
      url: url,
      request: { ...req, documentImages: documentImageListForLog },
      response: null,
      source: SOURCE.ORDER,
      source_type: SOURCE_TYPE.ORDER,
      source_id: order.order_id,
    })
    // throws AuthError instead of returning it. Save the response, then rethrow so the credential is blocked.
    let result
    try {
      result = await post({ credential: credential, url: url, reqBody: req })
    } catch (e) {
      if (isAuthFailure(e)) {
        await PartnerRequestResponseDAO.updateById({
          id: partnerRequestResponseDO.id, params: {
            response: { status: e?.response?.status, headers: e?.response?.headers, data: e?.response?.data },
          }
        })
      }
      throw e
    }
    const successStatus = 201
    partnerRequestResponseDO = await PartnerRequestResponseDAO.updateById({
      id: partnerRequestResponseDO.id, params: {
        response: result.status == successStatus ? {
          status: result?.status,
          headers: result?.headers,
          data: result?.data,
        } : {
          status: result?.response?.status,
          headers: result?.response?.headers,
          data: result?.response?.data,
        }
      }
    })

    // Handle response
    const response = partnerRequestResponseDO.response
    if (response.status != successStatus) {
      await ShipmentOrderDAO.updateById({ id: order.id, params: { status: ORDER_STATUS.PENDING_SUBMIT, display_err: { order: response.data?.detail || response.data?.message } } })
      throw response
    }

    const resp = response.data
    const trackNo = resp?.shipmentTrackingNumber
    const prn = resp?.dispatchConfirmationNumber
    const documentList = await uploadShipmentDocuments({ order })

    return {
      orderId: order.order_id,
      trackNo: trackNo,
      prn: prn, // pickup request number

      documentList: documentList,
    }
  },
  // standalone pickup for an existing shipment; the first pickup is booked inside submitOrder
  async bookPickup({ credential, order }: { credential: any, order: any }): Promise<PickupResult> {
    const pickup = order.pickup
    const timezone = getTimezoneByCountry(pickup?.shipper_country_a2, pickup?.shipper_spcode)
    const readyAt = buildPickupReadyDateTime(pickup, timezone)
    if (!readyAt) throw new Error("Pickup date or ready time is missing")

    const req: any = {
      "plannedPickupDateAndTime": readyAt.format("YYYY-MM-DDTHH:mm:ss [GMT]Z"),
      "closeTime": normalizeCloseTime(pickup.close_time),
      "location": pickup.pickup_point || undefined,
      "locationType": pickup.is_residential ? "residence" : "business",
      "accounts": [{ "typeCode": "shipper", "number": credential.account_no }],
      "customerDetails": {
        "shipperDetails": buildPickupDetails(credential, order),
      },
      "shipmentDetails": [{
        "productCode": order.service,
        "localProductCode": order.service,
        "isCustomsDeclarable": true,
        "unitOfMeasurement": "metric",
        "shipmentTrackingNumber": order.track_no || undefined,
        "packages": buildPackageList(order),
      }],
    }
    const specialInstructions = buildSpecialInstructions(pickup)
    if (specialInstructions) req.specialInstructions = specialInstructions

    const url = await getUrl('/pickups')
    const resp = await sendPickupRequest({
      partner: PARTNER.DHL,
      partnerVersion: PARTNER_VERSION.DHL.V1_BASIC,
      method: "POST",
      url: url,
      body: req,
      orderId: order.order_id,
      send: () => post({ credential, url, reqBody: req }).then(throwIfRequestError),
    })

    const prn = resp.data?.dispatchConfirmationNumbers?.[0]
    if (!isSuccessStatus(resp.status) || !prn) throw new Error(getDhlErrorMessage(resp))
    return { prn: prn }
  },
  async cancelPickup({ credential, order, prn, reason }: { credential: any, order: any, prn: string, reason: string }): Promise<void> {
    if (!prn) throw new Error("DHL dispatch confirmation number is missing, cannot cancel")

    const query = new URLSearchParams({ requestorName: cutString(credential.display_name || "Shipme", 35), reason: reason || "Cancelled by Shipme" })
    const url = `${await getUrl(`/pickups/${encodeURIComponent(prn)}`)}?${query.toString()}`
    const resp = await sendPickupRequest({
      partner: PARTNER.DHL,
      partnerVersion: PARTNER_VERSION.DHL.V1_BASIC,
      method: "DELETE",
      url: url,
      orderId: order.order_id,
      send: () => _delete({ credential, url }),
    })

    if (!isSuccessStatus(resp.status)) throw new Error(getDhlErrorMessage(resp))
  },
  async track({ credential, trackNo }): Promise<[TrackResult, ResultError]> {
    try {
      const url = strapi.config.get('url.dhl.base', '') + '/tracking?shipmentTrackingNumber=' + encodeURI(trackNo) // TODO: consider batch tracking
      const result = await get({ credential, url })
      if (result.status != 200) throw result // TODO: handle error

      const shipmentList = result.data?.shipments || []
      if (shipmentList.length <= 0) {
        // handle invalid response from ups
        console.error("DHL response missing shipment", result.data)
        return [null, { ...ERRORS.VENDOR_INVALID_RESP, meta: result.data }]
      }

      let status = TRACKING_STATUS.PENDING_PICKUP.code
      const shipment = shipmentList[0] || {}
      let activityList = []

      for (const event of (shipment.events || [])) {
        const dateTime = moment.tz(event.date + event.time, "YYYY-MM-DDHH:mm:ss", "Asia/Hong_Kong");
        const address = { countryA3: event.serviceArea?.code };
        const vendorStatus = { typeCode: event.typeCode };

        if (event.typeCode == "PU") status = TRACKING_STATUS.PROCESSING.code;
        if (event.typeCode == "OK") status = TRACKING_STATUS.DELIVERED.code;

        activityList.push({
          unixMillis: dateTime.valueOf(),
          description: event.description,
          vendorStatus: vendorStatus,
          address: address,
        });
      }

      const trackResult = {
        trackNo: shipment.shipmentTrackingNumber,
        status: status,
        description: shipment.description,
        packageCount: shipment.numberOfPieces,
        activityList: activityList,
        raw: result.data // raw result from vendor
      }
      return [trackResult, null]
    } catch (e) {
      //  auth failure must leave this function so tracking can block and retry once.
      if (isAuthFailure(e)) {
        throw e instanceof AuthError ? e : new AuthError("invalid_secret", "Credential details are invalid", e)
      }
      console.error(e)
      // TODO: OMG, cause don't know why not found in testnet
      return [{ trackNo: trackNo, status: TRACKING_STATUS.ERROR.code, description: '', packageCount: -1, activityList: [], raw: {} }, null]
    }
  },
}

async function voidShipment({ credential, order }) {
  const shipmentId = order?.track_no
  if (!shipmentId) throw new Error("Missing shipment id")
  const requestorName = (order.shipper_name || credential?.display_name || "Shipme").toString().slice(0, 45)
  const url = await getUrl(`/shipments/${encodeURIComponent(shipmentId)}?requestorName=${encodeURIComponent(requestorName)}`)
  console.log('dhl call cancel', shipmentId)
  const resp = await del({ credential, url })
  return resp?.data
}

/* Methods */

async function get({ credential, url }) {
  const config = { headers: await getHeaders(credential) }
  return axios.get(url, config)
}

async function del({ credential, url }) {
  const config = { headers: await getHeaders(credential) }
  try {
    return await axios.delete(url, config)
  } catch (e) {
    const unauthorized = e?.response?.status === 401 || e?.response?.status === 403
    if (unauthorized) {
      throw new AuthError("invalid_secret", "Credential details are invalid", e)
    }
    const detail = e?.response?.data?.detail || e?.response?.data?.message
    if (detail) throw new Error(detail)
    throw e
  }
}

async function post({ credential, url, reqBody }) {
  const config = { headers: await getHeaders(credential) }
  try {
    return await axios.post(url, reqBody, config)
  } catch (e) {
    // Unauthorized used to be returned as a value, so submit never blocked the credential.
    const unauthorized = e?.response?.status === 401
      || e?.response?.data?.reasons?.some(reason => reason?.msg?.includes("Unauthorized"))
    if (unauthorized) {
      throw new AuthError("invalid_secret", "Credential details are invalid", e)
    }
    return e
  }
}

async function _delete({ credential, url }) {
  const config = { headers: await getHeaders(credential) }
  try {
    return await axios.delete(url, config)
  } catch (e) {
    if (e?.response?.status === 401) throw new AuthError("invalid_secret", "Credential details are invalid", e)
    throw e
  }
}

// post() returns non-auth errors instead of throwing them
function throwIfRequestError(result: any) {
  if (result instanceof Error || result?.isAxiosError) throw result
  return result
}

/* Internal */

function getDhlErrorMessage(resp: PickupHttpResponse) {
  const data = resp?.data
  const message = data?.detail || data?.message || (data?.reasons || []).map((reason: any) => reason?.msg).filter(Boolean).join(", ")
  return message || `DHL pickup request failed (HTTP ${resp?.status})`
}

function buildPackageList(order: any) {
  let packageList = []
  for (let pkg of order.packages || []) {
    for (let i = 0; i < pkg.quantity; i++) {
      packageList.push({ "weight": pkg.weight, "dimensions": { "length": pkg.length, "width": pkg.width, "height": pkg.height } })
    }
  }
  return packageList
}

function buildPickupDetails(credential: any, order: any) {
  const pickup = order.pickup

  let pickupCity = pickup.shipper_city || pickup.shipper_country_a2
  if (pickup.shipper_country_a2 == "HK") {
    pickupCity = pickup.shipper_country_a2
    pickup.shipper_spcode = null
  }
  let pickupCountry = countries[pickupCity.toUpperCase().trim()]
  pickupCity = pickupCountry ? pickupCountry.name : pickupCity

  const postalAddress: any = {
    "cityName": pickupCity,
    "countryCode": pickup.shipper_country_a2,
  }
  const pickupPostalCode = normalizePostalCode(pickup.shipper_postcode)
  if (pickupPostalCode) postalAddress.postalCode = pickupPostalCode

  const addressLineList = splitStringByLength(pickup.address_line, 45)
  if (addressLineList.length >= 1) postalAddress.addressLine1 = addressLineList[0]
  if (addressLineList.length >= 2) postalAddress.addressLine2 = addressLineList[1]
  if (addressLineList.length >= 3) postalAddress.addressLine3 = addressLineList[2]

  return {
    "postalAddress": postalAddress,
    "contactInformation": {
      "phone": pickup.phone_country_code + pickup.phone_no,
      "companyName": cutString(pickup.company_name?.length > 0 ? pickup.company_name : credential.display_name, 100),
      "fullName": cutString(order.shipper_name, 22),
    },
  }
}

function buildSpecialInstructions(pickup: any) {
  const specialInstruction = `${pickup?.instructions || ''}`.trim()
  return specialInstruction ? [{ "value": specialInstruction }] : null
}

async function getUrl(path: string): Promise<string> {
  return strapi.config.get('url.dhl.base', '') + path;
}

async function getHeaders(credential) {
  // set content-type header and data as json in args parameter
  let basicAuth = Buffer.from(credential.username + ":" + credential.password).toString("base64");
  return {
    "Content-Type": "application/json",
    "Authorization": "Basic " + basicAuth,
  }
}

function getSignatureServiceCode(signatureType: string) {
  switch (signatureType) {
    case SIGNATURE_TYPE.REQUIRED:
      return DHL_SERVICE_CODE.SIGNATURE
    case SIGNATURE_TYPE.ADULT_REQUIRED:
      return DHL_SERVICE_CODE.ADULT_SIGNATURE
    default:
      return
  }
}

function splitStringByLength(str, length) {
  if (!str) return []
  let result = []
  while (str.length > length) {
    result.push(str.slice(0, length))
    str = str.slice(length)
  }
  if (str.length > 0) result.push(str)
  return result
}

function cutString(str, length) {
  if (!str) return str
  if (str.length > length) {
    return str.slice(0, length)
  }
  return str
}

function normalizeCloseTime(closeTime: string) {
  if (!closeTime) return undefined
  if (closeTime.includes(":")) return closeTime
  return `${closeTime.slice(0, 2)}:${closeTime.slice(2)}`
}

function normalizePostalCode(postalCode: string) {
  if (!postalCode) return "0000"
  if (postalCode == "N/A" || postalCode?.match(/^[0]+$/)) return "0000"
  return postalCode
}

function buildPlannedShippingDateAndTime(countryCode: string, stateCode: string, pickup?: any) {
  const timezone = getTimezoneByCountry(countryCode, stateCode)
  const pickupReadyDateTime = buildPickupReadyDateTime(pickup, timezone)
  return (pickupReadyDateTime || moment().tz(timezone)).format("YYYY-MM-DDTHH:mm:ss [GMT]Z")
}

function buildPickupReadyDateTime(pickup: any, timezone: string) {
  if (!pickup?.pickup_date || !pickup?.ready_time) return null

  const dateTime = moment.tz(`${pickup.pickup_date}${pickup.ready_time}`, "YYYYMMDDHHmm", timezone)
  return dateTime.isValid() ? dateTime : null
}
