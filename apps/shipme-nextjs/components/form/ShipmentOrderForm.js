import { AutoComplete, Button, Card, Checkbox, Col, DatePicker, Descriptions, Form, Input, InputNumber, message, Popconfirm, Popover, Radio, Row, Select, Table, TimePicker, Upload, Modal } from 'antd';
import { InboxOutlined, InfoCircleOutlined, MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';

import countries from "countries-list";
import moment from "moment-timezone";
import dayjs from 'dayjs';
import BigNumber from "bignumber.js";

import { addressService } from "../../services/address.service";
import { shipmentOrderService } from "../../services/shipment.order.service";
import { fileService } from "../../services/file.service";
import customerClient from "../../helpers/customer-client";
import quotationStore from "../../components/store/quotation-store";

import { useState, useEffect } from 'react';
import getConfig from "next/config";
import { COMMERCIAL_INVOICE_UNIT_OPTION_MAP, GO_RESP_CODE, SP_CODE_REQUIRED_COUNTRY_LIST, VENDOR } from '../../services/constants';
import { VENDOR_MAP, VENDOR_SERVICE_MAP } from '../constants/vendor';
import Confirm from '../elements/Confirm';
import BaseTable from '../table/BaseTable';
import { rateService } from '../../services/rate.service';
import { isTestnetEnv } from '../../utils/runtime';
import { getTimezoneByCountry } from '../../utils/timezone';
import { getPickupRule } from '../../utils/pickup';

const countryCodeList = require('country-codes-list').all()
const phoneCountryMap = countryCodeList.reduce((m, code) => { m[code.countryCode] = code.countryCallingCode; return m }, {})
const phoneCountryCodeList = [...new Set(countryCodeList.map(a => a.countryCallingCode))].sort((a, b) => a.localeCompare(b));
const phoneCountryCodeOptionList = phoneCountryCodeList.map(code => { return { value: code, label: "+" + code } })

const isSpCodeNotRequired = (countryA2) => !!countryA2 && !SP_CODE_REQUIRED_COUNTRY_LIST.includes(countryA2)

const ruleRequired = { required: true, message: "required" }
const ruleMax30 = { max: 30, message: "max: 30 characters, including space" }
const ruleMax35 = { max: 35, message: "max: 35 characters, including space" }
const ruleOnlyAlphabetSpace = { pattern: /^[a-zA-Z\s]+$/, message: "only allow English and space" }
const ruleOnlyAlphanumericSpace = { pattern: /^[a-zA-Z\d\s]+$/, message: "only allow alphabets, number, and space" }
const rulePhoneNo = { pattern: /^[0-9]{1,}?$/, message: "invalid" }
const digitsOnly = (value) => (value ?? "").toString().replace(/\D/g, "")
const ruleEmail = { type: 'email', message: "invalid" }
const ruleShipmeAcctNo = { pattern: /^00[A-Z]\d{3}$/, message: 'invalid' }
const rulePositiveNum = {
  validator: (_, value) => value > 0 ? Promise.resolve() : Promise.reject(new Error('must greater than 0')),
}
const rulePositiveInt = {
  validator: (_, value) => Number.isInteger(value) && value > 0 ? Promise.resolve() : Promise.reject(new Error('must greater than 0')),
}
const LITHIUM_DESCRIPTION_PREFIX = {
  PI966: "PI966 section II/UN3481",
  PI967: "PI967 section II/UN3481",
}
const UPS_BUSINESS_INDICATOR_OPTION_LIST = [
  { value: "b2b", label: "B2B - Business to Business" },
  { value: "b2c", label: "B2C - Business to Consumer" },
]
const ruleHsCode = { min: 6, max: 15, message: "invalid" }
const ruleRequiredWhenConsigneeAccountExists = (form) => {
  return {
    validator: (_, value) => !form.getFieldValue(['tax_and_duty', 'pay_by_acct']) || !!value ? Promise.resolve() : Promise.reject(new Error('required')),
  }
}
const ruleVatRequired = (form) => {
  return { validator: (_, value) => !form.getFieldValue(['invoice', 'vat']) || !!value ? Promise.resolve() : Promise.reject(new Error('required')), }
}
const ruleEoriRequired = (form) => {
  return { validator: (_, value) => !form.getFieldValue(['invoice', 'eori']) || !!value ? Promise.resolve() : Promise.reject(new Error('required')), }
}
const ruleCommodityDescriptionMin3 = {
  validator: (_, value) => {
    const text = `${value || ""}`.trim()
    if (!text || text.length >= 3) return Promise.resolve()
    return Promise.reject(new Error("minimum 3 characters"))
  },
}
const ruleFedexShipperCityMin3 = (vendor) => {
  return { validator: (_, value) => vendor != "fedex" || value?.length >= 3 ? Promise.resolve() : Promise.reject(new Error('minimum 3 characters')), }
}
const ruleFedexReceiverCityMin3 = (vendor) => {
  return { validator: (_, value) => vendor != "fedex" || value?.length >= 3 ? Promise.resolve() : Promise.reject(new Error('minimum 3 characters')), }
}
const ruleEeiRequired = (vendor, form) => {
  return {
    validator: (_, value) => {
      if (!!value?.trim()) return Promise.resolve(); // already inputted

      if (vendor != "fedex") return Promise.resolve();
      if (form.getFieldValue('shipper_country_a2') != "US") return Promise.resolve();

      const productList = form.getFieldValue(['invoice', 'products']) || []
      const total = productList.reduce((sum, product) => {
        return sum.plus(new BigNumber(product.no_of_unit).times(new BigNumber(product.unit_value)))
      }, new BigNumber(0))
      if (total.isLessThan(new BigNumber(2500))) return Promise.resolve();

      return Promise.reject(new Error('required'))
    }
  }
}

const autoCompleteOptionFilter = (inputValue, option) => option.label.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1

const toDraftPickup = (pickup) => {
  const next = { ...(pickup || {}) }
  for (const key of ["pickup_date_dayjs", "ready_time_dayjs", "close_time_dayjs"]) {
    if (next[key] == null) continue
    const value = dayjs(next[key])
    next[key] = value.isValid() ? value.toISOString() : null
  }
  return next
}

const defaultPickup = {
  is_needed: true,
  pickup_point: "",
  total_weight: 0,
  instructions: "",
  date: null,
  ready_time_dayjs: null,
  close_time_dayjs: null,
  pickup_date_dayjs: dayjs(),
}

const defaultInitialValues = {
  shipper_country_a2: "HK",
  shipper_postcode: "N/A",
  shipper_spcode: "",
  shipper_city: "",
  shipper_street: "",
  shipper_addr: "",
  shipper_is_residential: false,
  shipper_name: "",
  shipper_company_name: "",
  shipper_phone_country_code: "",
  shipper_phone_no: "",
  shipper_email: "",
  shipper_ref_no: "",

  receiver_country_a2: "",
  receiver_postcode: "",
  receiver_spcode: "",
  receiver_city: "",
  receiver_street: "",
  receiver_addr: "",
  receiver_is_residential: false,
  receiver_name: "",
  receiver_company_name: "",
  receiver_phone_country_code: "",
  receiver_phone_no: "",
  receiver_email: "",

  packages: [{ quantity: 1 }],

  pickup: defaultPickup,

  invoice: {
    type: "",
    export_reason: "SALE",
    ccy: "HKD",
    products: [
      {
        no_of_unit: 1,
        unit_measurement: "PC",
        origin_country_a2: "HK",
      }
    ],
  },

  vendor_service: "ups;65",
  spec_good_desc: "",
  declared_val_amt: 0,
  declared_val_ccy: "HKD",
  ioss_no: "",
  tax_and_duty: {
    pay_by: "",
    pay_by_acct: "",
  },
  signature_type: "",
  additional: {
    service_point: null,
    is_document: false,
    package_type: "YOUR_PACKAGING",
    lithium_cells: "",
    pi966: { is_required: false, packages: null },
    pi967: { is_required: false, packages: null },
    upload: [{ type: "OTHER", files: [] }],
  },
  is_direct_delivery_only: false,
}

const DHL_SAME_DAY_PICKUP_CUTOFF = "11:15"
const DEFAULT_NEXT_DAY_PICKUP_READY_TIME = "10:30"

const buildOriginDateTime = (date, time, timezone) => {
  const pickupDate = dayjs(date)
  const pickupTime = dayjs(time)
  if (!pickupDate.isValid() || !pickupTime.isValid()) return null

  return moment.tz(`${pickupDate.format("YYYYMMDD")}${pickupTime.format("HHmm")}`, "YYYYMMDDHHmm", timezone)
}

const toDayjsLocalClock = (dateTime) => dayjs(dateTime.format("YYYY-MM-DDTHH:mm:ss"))

const getNextPickupReadyTime = (now) => {
  return now.clone().second(0).millisecond(0).add(15 - (now.minute() % 15), "minutes")
}

const isSameDayPickupAvailable = (vendor, now) => {
  if (vendor == 'dhl') {
    const cutoff = moment.tz(`${now.format("YYYYMMDD")}${DHL_SAME_DAY_PICKUP_CUTOFF}`, "YYYYMMDDHH:mm", now.tz())
    return now.isBefore(cutoff)
  }

  const readyTime = getNextPickupReadyTime(now)
  return readyTime.clone().add(getPickupRule(vendor).windowMinutes, 'minutes').isSame(now, 'day')
}

export default function ShipmentOrderForm({ user, userConfig, values, onSubmit, lang = 'en', forceCreate = false, quotationKey = null }) {
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;
  const accountNoLabel = isTestnetEnv(env) ? "Account No." : "Shipme Account No.";

  const [open, setOpen] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  if (!!quotationKey) {
    const data = quotationStore.get({ key: quotationKey });
    if (!!data) {
      const q = data?.form || {};
      const v = data?.quotation || {};
      values = {
        shipper_country_a2: q.from.country_a2,
        shipper_postcode: q.from.postal_code,
        shipper_spcode: q.from.sp_code,
        shipper_city: q.from.city,
        shipper_is_residential: !!q.from.is_residential,

        receiver_country_a2: q.to.country_a2,
        receiver_postcode: q.to.postal_code,
        receiver_spcode: q.to.sp_code,
        receiver_city: q.to.city,
        receiver_is_residential: !!q.to.is_residential,

        packages: q.package_list.map(pkg => {
          return {
            quantity: pkg.quantity,
            weight: pkg.weight,
            length: pkg.length,
            width: pkg.width,
            height: pkg.height,
          }
        }),

        tax_and_duty: { pay_by: q.tax_and_duty?.type },
        signature_type: q.additional?.signature_type,
        is_direct_delivery_only: q.additional?.is_direct_delivery_only,
        additional: {
          is_document: q.additional?.is_document,
          package_type: q.additional?.package_type || "YOUR_PACKAGING",
          lithium_cells: q.additional?.lithium_cells,
        },

        vendor_service: `${v.service?.vendor};${v.service?.service}`,
      };
    }
  }

  let initialValues = { ...(values || {}) }
  if (!!initialValues.vendor && !!initialValues.service) initialValues.vendor_service = `${initialValues.vendor};${initialValues.service}`
  initialValues = {
    ...defaultInitialValues,
    ...initialValues,
    pickup: { ...defaultInitialValues.pickup, ...(initialValues.pickup || {}) },
    invoice: { ...defaultInitialValues.invoice, ...(initialValues.invoice || {}) },
  }
  if (!initialValues.vendor_service) initialValues.vendor_service = userConfig?.vendor_service?.default || 'ups;65';

  const [modal, contextHolder] = Modal.useModal();

  /* Form */
  const [form] = Form.useForm();
  const isShipperSpCodeDisabled = isSpCodeNotRequired(Form.useWatch("shipper_country_a2", form))
  const isReceiverSpCodeDisabled = isSpCodeNotRequired(Form.useWatch("receiver_country_a2", form))
  useEffect(() => {
    if (isShipperSpCodeDisabled) form.setFieldValue("shipper_spcode", "")
  }, [isShipperSpCodeDisabled])
  useEffect(() => {
    if (isReceiverSpCodeDisabled) form.setFieldValue("receiver_spcode", "")
  }, [isReceiverSpCodeDisabled])
  const [isQuoting, setIsQuoting] = useState(false)
  const [isSavingDraft, setIsSavingDraft] = useState(false)
  const [isCreatingOrder, setIsCreatingOrder] = useState(false)
  const [draftOrderId, setDraftOrderId] = useState(!forceCreate ? values?.id : null)

  const [vendor, setVendor] = useState(initialValues.vendor_service.split(';')[0])
  const [isExport, setIsExport] = useState(initialValues.shipper_country_a2 ? initialValues.shipper_country_a2 == 'HK' : null)
  const [isDocument, setIsDocument] = useState(false)
  const [tnd_pay_by, setTndPayBy] = useState(initialValues.tax_and_duty?.pay_by)
  const [quotation, setQuotation] = useState(null);
  const [isInvoiceNeeded, setIsInvoiceNeeded] = useState(initialValues?.invoice?.type == "required");
  const [isInvoiceSelfUpload, setIsInvoiceSelfUpload] = useState(initialValues?.invoice?.type == "self_upload");
  const [selfUploadInvoice, setSelfUploadInvoice] = useState(null);
  const [isPickupNeeded, setIsPickupNeeded] = useState(initialValues?.pickup?.is_needed != false);
  const [isPickupAvailable, setIsPickupAvailable] = useState(true);
  const [isPi966, setIsPi966] = useState(false);
  const [isPi967, setIsPi967] = useState(false);
  const [isInvoiceCcyDisabled, setIsInvoiceCcyDisabled] = useState(initialValues?.shipper_country_a2 == "US" && initialValues.vendor_service.split(';')[0] == "fedex");

  const [allowedTime, setAllowedTime] = useState(null);

  const [userAddressList, setUserAddressList] = useState([]);
  const [companyAddressMap, setCompanyAddressMap] = useState({});
  const [userCustomer, setUserCustomer] = useState(null);
  const [additionalDocumentTypeOptionList, setAdditionalDocumentTypeOptionList] = useState(
    Object.values(VENDOR_MAP[vendor]?.additional_document || {})?.map(doc => ({ value: doc.value, label: doc.label })) || []
  );

  const [isServicePointEnabled, setIsServicePointEnabled] = useState(false);
  const [servicePointList, setServicePointList] = useState([]);
  const [selectedServicePoint, setSelectedServicePoint] = useState(null);
  const [isLoadingServicePoint, setIsLoadingServicePoint] = useState(false);
  const [signatureType, setSignatureType] = useState(initialValues?.signature_type);

  const getTotalWeightFromPkg = (pkgs) => {
    let total = pkgs.reduce((sum, pkg) => {
      const quantity = new BigNumber(pkg.quantity)
      return pkg.weight ? BigNumber.sum(sum, quantity.times(new BigNumber(pkg.weight))) : sum
    }, new BigNumber(0))

    if (total.isNaN()) total = new BigNumber(0)
    return total.toNumber();
  }

  const isCommodityWeightGreaterThanPackageWeight = () => {
    const products = form.getFieldValue(["invoice", "products"]) || []
    const commodityWeight = products.reduce((sum, product) => {
      return product?.weight ? BigNumber.sum(sum, new BigNumber(product.weight)) : sum
    }, new BigNumber(0))
    const packageWeight = new BigNumber(getTotalWeightFromPkg(form.getFieldValue("packages") || []))
    if (commodityWeight.isNaN() || packageWeight.isNaN()) return false
    return commodityWeight.isGreaterThan(packageWeight)
  }

  const ruleCommodityWeight = {
    validator: () => {
      if (!isCommodityWeightGreaterThanPackageWeight()) return Promise.resolve()
      return Promise.reject(new Error('this weight cannot be greater than package weight'))
    },
  }

  const prefixInvoiceProductDescriptions = (prefix) => {
    const products = form.getFieldValue(["invoice", "products"]) || []
    if (products.length <= 0) return

    const updatedProducts = products.map(product => {
      const p = product || {}
      return { ...p, desc: addLithiumDescriptionText(p.desc || "", prefix) }
    })
    form.setFieldValue(["invoice", "products"], updatedProducts)
  }

  const addLithiumDescriptionText = (description, text) => {
    const value = `${description || ""}`
    if (!value) return text
    if (value == text || value.startsWith(`${text}, `)) return value
    return `${text}, ${value}`
  }

  const removeLithiumDescriptionText = (description, text) => {
    const value = `${description || ""}`
    const commaPrefix = `${text}, `
    if (value.includes(commaPrefix)) return value.split(commaPrefix).join("")
    if (value.includes(text)) return value.split(text).join("").replace(/^, /, "").replace(/, $/, "")
    return value
  }

  const removeInvoiceProductDescriptionText = (text) => {
    const products = form.getFieldValue(["invoice", "products"]) || []
    if (products.length <= 0) return

    const updatedProducts = products.map(product => {
      const p = product || {}
      return { ...p, desc: removeLithiumDescriptionText(p.desc || "", text) }
    })
    form.setFieldValue(["invoice", "products"], updatedProducts)
  }

  const prefixLithiumDescriptions = (prefix) => {
    const goodsDescription = form.getFieldValue("spec_good_desc") || ""
    form.setFieldValue("spec_good_desc", addLithiumDescriptionText(goodsDescription, prefix))

    const reference = form.getFieldValue("shipper_ref_no") || ""
    form.setFieldValue("shipper_ref_no", addLithiumDescriptionText(reference, prefix))

    prefixInvoiceProductDescriptions(prefix)
  }

  const removeLithiumDescription = (text) => {
    const goodsDescription = form.getFieldValue("spec_good_desc") || ""
    form.setFieldValue("spec_good_desc", removeLithiumDescriptionText(goodsDescription, text))

    const reference = form.getFieldValue("shipper_ref_no") || ""
    form.setFieldValue("shipper_ref_no", removeLithiumDescriptionText(reference, text))

    removeInvoiceProductDescriptionText(text)
  }

  /* Options */
  const currencyOptionList = Intl.supportedValuesOf("currency").map(code => { return { value: code, label: code } });

  const countryOptionList = Object.entries(countries.countries).map(([alpha2, country], i) => {
    return { value: alpha2, label: alpha2 + " - " + country.name }
  })


  userConfig = userConfig || {};
  const userVendorServiceConfig = userConfig.vendor_service || {};
  const allowedVendorServiceList = Object.entries(VENDOR_SERVICE_MAP).filter(([key, value]) => { return userVendorServiceConfig[key] == true });
  if (!allowedVendorServiceList || allowedVendorServiceList.length <= 0) {
    message.error("No service available");
    return null;
  }
  const allowedVendorServiceOptionList = allowedVendorServiceList.map(([key, m]) => { return { value: key, label: m.vendor?.toUpperCase() + ' - ' + m.name } })
  if (!userVendorServiceConfig[initialValues.vendor_service]) initialValues.vendor_service = allowedVendorServiceList[0][0]

  const spCodeMap = addressService.getSpCodeMap()
  const [shipperSpCodeOptionList, setShipperSpCodeOptionList] = useState([])
  const [receiverSpCodeOptionList, setReceiverSpCodeOptionList] = useState([])

  const [spCodeCityMap, setSpCodeCityMap] = useState({});
  const [shipperCityOptionList, setShipperCityOptionList] = useState([]);
  const [receiverCityOptionList, setReceiverCityOptionList] = useState([]);

  const [addressCompanyOptionList, setAddressCompanyOptionList] = useState([])
  const [shipperAddressCompanyOptionList, setShipperAddressCompanyOptionList] = useState([])
  const [receiverAddressCompanyOptionList, setReceiverAddressCompanyOptionList] = useState([])

  const [shipperCountryA2, setShipperCountryA2] = useState(initialValues?.shipper_country_a2)

  const [credentialRatingList, setCredentialRatingList] = useState([])

  const [isLoading, setIsLoading] = useState(false)

  /* Validator */

  const validateForm = async () => {
    try {
      await form.validateFields();

      let isValid = await validatePackages()
      isValid = isValid && await validatePickup()
      isValid = isValid && await validateInvoice()
      return isValid
    } catch (e) {
      message.error("Please check the form again")
      console.log(e)
      return false
    }
  }

  const validatePackages = async () => {
    const packages = form.getFieldValue("packages") || []
    if (packages?.length <= 0) {
      message.error("Minimum: 1 package")
      return false;
    }

    return true;
  }

  const validateInvoice = async () => {
    if (!VENDOR[vendor].isCommercialInvoiceRequired && !isInvoiceNeeded && !isInvoiceSelfUpload) {
      return true;
    }

    if (form.getFieldValue(["invoice", "products"])?.length <= 0) {
      message.error("Commercial Invoice: minmum 1 products")
      return false;
    }

    return true;
  }

  const validatePickup = async () => {
    if (!isPickupNeeded) {
      let pickup = form.getFieldValue("pickup") || {}
      pickup.is_needed = false
      form.setFieldValue("pickup", pickup)
      return true;
    }

    const values = form.getFieldsValue()
    const pickupTimezone = getTimezoneByCountry(values.shipper_country_a2, values.shipper_spcode)
    const now = moment.tz(pickupTimezone);
    let pickup = Object.assign({}, form.getFieldValue("pickup"));
    const pickupDate = dayjs(pickup.pickup_date_dayjs)
    const pickupReadyAt = buildOriginDateTime(pickup.pickup_date_dayjs, pickup.ready_time_dayjs, pickupTimezone)
    const pickupCloseAt = buildOriginDateTime(pickup.pickup_date_dayjs, pickup.close_time_dayjs, pickupTimezone)

    if (!pickupDate.isValid() || !pickupReadyAt?.isValid() || !pickupCloseAt?.isValid()) {
      message.error('pickupDate is not valid:', pickup.pickup_date_dayjs);
      return false;
    }

    if (pickupReadyAt.isBefore(now)) {
      message.error("Pickup date is outdated, page is refreshed")
      refreshPickupDate()
      return false
    }

    if (pickupReadyAt.isSame(now, 'day') && !isSameDayPickupAvailable(vendor, now)) {
      const error = vendor == 'dhl'
        ? `DHL same-day pickup must be booked by ${DHL_SAME_DAY_PICKUP_CUTOFF} origin time`
        : "Same-day pickup is no longer available, pickup date is refreshed"
      message.error(error)
      refreshPickupDate()
      return false
    }

    const minimumPickupWindowMinutes = getPickupRule(vendor).windowMinutes
    if (pickupCloseAt.diff(pickupReadyAt, 'minutes') < minimumPickupWindowMinutes) {
      message.error(`Pickup close time at least ${minimumPickupWindowMinutes / 60} hours after ready time`)
      return false;
    }

    return true
  }

  const preparePickup = () => {
    let pickup = Object.assign({}, form.getFieldValue("pickup"));
    const pickupDate = dayjs(pickup.pickup_date_dayjs)
    const pickupReadyTime = dayjs(pickup.ready_time_dayjs)
    const pickupCloseTime = dayjs(pickup.close_time_dayjs)

    pickup.pickup_date = pickupDate.format("YYYYMMDD")
    pickup.ready_time = pickupReadyTime.format("HHmm")
    pickup.close_time = pickupCloseTime.subtract(1, 'minutes').format("HHmm")

    const values = form.getFieldsValue()
    pickup.company_name = values.shipper_company_name
    pickup.address_line = [values.shipper_addr, values.shipper_addr_2, values.shipper_street].join(", ")
    pickup.shipper_city = values.shipper_city
    pickup.shipper_country_a2 = values.shipper_country_a2
    pickup.shipper_spcode = values.shipper_spcode
    pickup.shipper_postcode = values.shipper_postcode
    pickup.is_residential = values.shipper_is_residential
    pickup.phone_no = values.shipper_phone_no
    pickup.phone_country_code = values.shipper_phone_country_code

    const [_, service] = values.vendor_service?.split(";")
    pickup.pieces = [
      {
        vendor_service: service,
        quantity: values.packages.reduce((sum, pkg) => { return sum.plus(pkg.quantity) }, new BigNumber(0)),
        receiver_country_a2: values.receiver_country_a2,
      }
    ]

    pickup.weight_unit = "KGS"
    pickup.total_weight = getTotalWeightFromPkg(values.packages)

    pickup.is_overweight = false
    for (let i in values.packages) {
      let pkg = values.packages[i]
      if (pkg.weight > 32) values.is_overweight = true
      if (pickup.is_overweight) break
    }

    return pickup;
  }

  const saveDraft = async () => {
    setIsSavingDraft(true)
    try {
      const order = { ...form.getFieldsValue() }
      if (!!order.invoice?.file) delete order.invoice.file
      delete order.id

      const rawPickup = form.getFieldValue("pickup") || {}
      const canPreparePickup = dayjs(rawPickup.pickup_date_dayjs).isValid()
        && dayjs(rawPickup.ready_time_dayjs).isValid()
        && dayjs(rawPickup.close_time_dayjs).isValid()
        && Array.isArray(order.packages)
      order.pickup = toDraftPickup(rawPickup)
      if (canPreparePickup) {
        try {
          order.pickup = toDraftPickup(preparePickup())
        } catch (err) {
          order.pickup = toDraftPickup(rawPickup)
        }
      }

      if (isServicePointEnabled && selectedServicePoint) {
        order.service_point = {
          location_id: selectedServicePoint.locationId,
          location_type: selectedServicePoint.locationType,
          company_name: selectedServicePoint.contactAndAddress?.contact?.companyName,
          display_name: selectedServicePoint.contactAndAddress?.addressAncillaryDetail?.displayName,
          address: {
            street_lines: selectedServicePoint.contactAndAddress?.address?.streetLines,
            city: selectedServicePoint.contactAndAddress?.address?.city,
            state_or_province_code: selectedServicePoint.contactAndAddress?.address?.stateOrProvinceCode,
            postal_code: selectedServicePoint.contactAndAddress?.address?.postalCode,
            country_code: selectedServicePoint.contactAndAddress?.address?.countryCode,
          },
        }
      }

      const resp = await shipmentOrderService.saveDraft({
        draftId: draftOrderId,
        order: order,
      })
      if (!!resp?.order?.id) {
        setDraftOrderId(resp.order.id)
        message.success("Draft saved")
      }
    } catch (err) {
    } finally {
      setIsSavingDraft(false)
    }
  }

  /* Upload */

  const safeUploadInvoice = async () => {
    const invoice = form.getFieldValue("invoice") || {}
    if (!isInvoiceSelfUpload) return invoice

    if (!selfUploadInvoice) {
      message.error("Please upload invoice");
      return false;
    }

    let resp = await fileService.upload(selfUploadInvoice, 'user')
    let file = resp.data[0]
    let data = { ...invoice, upload_file_id: file.id }
    delete data.file
    return data
  }

  const safeUploadAdditionalDocuments = async () => {
    const documents = form.getFieldValue(["additional", "upload"]) || []
    if (!documents || documents.length === 0) return []

    const uploadedDocuments = []
    for (const document of documents) {
      if (!document.type) {
        message.error("Please select document type");
        return false;
      }

      const fileList = document.files?.fileList || []
      for (const fileItem of fileList) {
        const file = fileItem.originFileObj || fileItem
        const resp = await fileService.upload(file, 'user')
        const uploadedFile = resp.data[0]
        uploadedDocuments.push({
          type: document.type,
          upload_file_id: uploadedFile.id
        })
      }
    }
    return uploadedDocuments
  }

  /* Refresh */

  const refreshAdditionalDocumentTypeOptionList = (_vendor) => {
    const optionList = Object.values(VENDOR_MAP[_vendor]?.additional_document || {})?.map(doc => { return { value: doc.value, label: doc.label } })
    setAdditionalDocumentTypeOptionList(optionList || []);
    form.setFieldValue(["additional", "upload"], [{ type: "OTHER", files: [] }])
  }

  const refreshIsExport = () => {
    const is = form.getFieldValue("shipper_country_a2") == 'HK'
    setIsExport(is)

    if (userConfig?.is_company_name_editable) return

    if (is) {
      form.setFieldValue("shipper_company_name", "")
    } else {
      form.setFieldValue("receiver_company_name", "")
    }
  }

  const refreshPickupDate = ({ date, countryCode, pickupVendor } = {}) => {
    const formValues = form.getFieldsValue()
    const pickupTimezone = getTimezoneByCountry(countryCode || formValues.shipper_country_a2, countryCode ? null : formValues.shipper_spcode)
    const now = moment.tz(pickupTimezone);
    const effectiveVendor = pickupVendor || vendor
    const today = now.format("YYYY-MM-DD")
    const tomorrow = now.clone().add(1, 'day').format("YYYY-MM-DD")
    const lastDate = now.clone().add(getPickupRule(effectiveVendor).maxDaysAhead, 'days').format("YYYY-MM-DD")
    const requestedDate = date && dayjs(date).isValid() ? dayjs(date).format("YYYY-MM-DD") : null
    const isTodayAvailable = isSameDayPickupAvailable(effectiveVendor, now)

    let pickupDate = isTodayAvailable ? today : tomorrow
    if (requestedDate && requestedDate > today && requestedDate <= lastDate) pickupDate = requestedDate
    if (requestedDate == today && isTodayAvailable) pickupDate = requestedDate

    const defaultReadyTime = pickupDate == today
      ? getNextPickupReadyTime(now)
      : moment.tz(`${pickupDate}${DEFAULT_NEXT_DAY_PICKUP_READY_TIME}`, "YYYY-MM-DDHH:mm", pickupTimezone)
    const defaultCloseTime = defaultReadyTime.clone().add(getPickupRule(effectiveVendor).windowMinutes, 'minutes');

    setIsPickupAvailable(true)
    let pickup = form.getFieldValue("pickup") || {}
    pickup.pickup_date_dayjs = dayjs(defaultReadyTime.format("YYYY-MM-DD"))
    pickup.ready_time_dayjs = toDayjsLocalClock(defaultReadyTime)
    pickup.close_time_dayjs = toDayjsLocalClock(defaultCloseTime)

    form.setFieldValue("pickup", pickup)
    setAllowedTime(toDayjsLocalClock(defaultReadyTime))
  }

  const isPickupDateDisabled = (date) => {
    if (!date?.isValid()) return true

    const formValues = form.getFieldsValue()
    const pickupTimezone = getTimezoneByCountry(formValues.shipper_country_a2, formValues.shipper_spcode)
    const now = moment.tz(pickupTimezone)
    const selectedDate = date.format("YYYY-MM-DD")
    const today = now.format("YYYY-MM-DD")
    const lastDate = now.clone().add(getPickupRule(vendor).maxDaysAhead, 'days').format("YYYY-MM-DD")

    if (selectedDate == today) return !isSameDayPickupAvailable(vendor, now)
    return selectedDate < today || selectedDate > lastDate
  }

  const refreshCustomer = async (acctNo) => {
    if (acctNo == userCustomer?.acct_no) return

    const resp = await customerClient.getByAcctNo(acctNo)
    if (resp?.code != GO_RESP_CODE.SUCCESS) return

    const customer = resp?.data
    setUserCustomer(customer)

    const address = customer.address
    const contact = customer.contact_list?.length >= 1 ? customer.contact_list[0] : {}
    const phone_no = digitsOnly(contact?.phone_no)

    if (isExport) {
      form.setFieldValue('shipper_addr', address?.line_1)
      form.setFieldValue('shipper_addr_2', address?.line_2)
      form.setFieldValue('shipper_street', address?.line_3)
      form.setFieldValue('shipper_city', address?.line_4)

      contact?.contact_name && form.setFieldValue('shipper_name', contact?.contact_name)
      contact?.email && form.setFieldValue('shipper_email', contact?.email)
      phone_no && form.setFieldValue('shipper_phone_country_code', "852")
      phone_no && form.setFieldValue('shipper_phone_no', phone_no)
    } else {
      form.setFieldValue('receiver_addr', address?.line_1)
      form.setFieldValue('receiver_addr_2', address?.line_2)
      form.setFieldValue('receiver_street', address?.line_3)
      form.setFieldValue('receiver_city', address?.line_4)

      contact?.contact_name && form.setFieldValue('receiver_name', contact?.contact_name)
      contact?.email && form.setFieldValue('receiver_email', contact?.email)
      phone_no && form.setFieldValue('receiver_phone_country_code', "852")
      phone_no && form.setFieldValue('receiver_phone_no', phone_no)
    }
  }

  const refreshAddressList = (tag) => {
    addressService
      .getUserAddressList({ userId: user.id, userType: 'user', tag: tag })
      .then((resp) => {
        const list = resp.data || []
        const m = list.reduce((m, data) => {
          const address = data.attributes || {}
          m[address.company] = m[address.company] || { ...address, id: data.id }
          return m
        }, {})
        setCompanyAddressMap(m)

        setUserAddressList(resp.data.map(data => { return { ...data.attributes, id: data.id } }))

        let shipperAddressCompanyList = []
        let receiverAddressCompanyList = []
        let addressCompanyList = []
        Object.entries(m).forEach(([company, address]) => {
          const label = `${address.company || ''}, ${address.name || ''}, ${address.country_a2 || ''}, ${address.postcode || ''}, ${address.line_1 || ''}`
          const option = {
            value: company,
            label: <>
              <Popconfirm
                title={`Confirm Remove Address:`}
                description={label}
                onConfirm={(e) => {
                  e.stopPropagation();
                  addressService.removeUserAddress({ id: address.id, userType: 'user' }).then(() => {
                    refreshAddressList(form.getFieldValue("shipme_acct_no"))
                  }).catch(e => {
                    message.error("Failed to remove address, please try again later")
                  })
                }}
                onCancel={(e) => { e.stopPropagation(); }}
              >
                <MinusCircleOutlined
                  onClick={(e) => { e.stopPropagation(); }}
                  style={{ paddingRight: '5px' }}
                />
              </Popconfirm>

              {label}
            </>
          }

          if (address.meta?.type == 'shipper') {
            shipperAddressCompanyList.push(option);
          } else if (address.meta?.type == 'receiver') {
            receiverAddressCompanyList.push(option);
          } else {
            addressCompanyList.push(option);
          }
        })

        setShipperAddressCompanyOptionList(shipperAddressCompanyList)
        setReceiverAddressCompanyOptionList(receiverAddressCompanyList)
        setAddressCompanyOptionList(addressCompanyList)
      })
  }

  const refreshShipperCity = (latestSpCodeCityMap) => {
    const countryA2 = form.getFieldValue("shipper_country_a2")
    const postalCode = form.getFieldValue("shipper_postcode")
    const spCode = form.getFieldValue("shipper_spcode")

    const m = latestSpCodeCityMap || spCodeCityMap
    const countryMap = m[countryA2] || {}
    const postalCodeMap = countryMap[postalCode] || {}
    const citySet = postalCodeMap[spCode]

    setShipperCountryA2(countryA2)
    setShipperCityOptionList([])
    if (!citySet || citySet.length <= 0) return
    const cityList = [...citySet]

    form.setFieldValue("shipper_city", cityList[0])
    setShipperCityOptionList(cityList.map(city => { return { value: city, label: city } }))
  }

  const refreshReceiverCity = (latestSpCodeCityMap) => {
    const countryA2 = form.getFieldValue("receiver_country_a2")
    const postalCode = form.getFieldValue("receiver_postcode")
    const spCode = form.getFieldValue("receiver_spcode")

    const m = latestSpCodeCityMap || spCodeCityMap
    const countryMap = m[countryA2] || {}
    const postalCodeMap = countryMap[postalCode] || {}
    const citySet = postalCodeMap[spCode]

    setReceiverCityOptionList([])
    if (!citySet || citySet.length <= 0) return
    const cityList = [...citySet]

    form.setFieldValue("receiver_city", cityList[0])
    setReceiverCityOptionList(cityList.map(city => { return { value: city, label: city } }))
  }

  const refreshShipperSpCodeAndCityOptionList = async () => {
    setShipperSpCodeOptionList([])
    setShipperCityOptionList([])
    form.setFieldValue("shipper_spcode", "")
    form.setFieldValue("shipper_city", "")

    const countryA2 = form.getFieldValue("shipper_country_a2")
    const postalCode = form.getFieldValue("shipper_postcode")?.trim(" ", "")

    if (!postalCode || postalCode == "" || postalCode == "N/A") {
      const optionList = spCodeMap[countryA2] && Object.entries(spCodeMap[countryA2]).map(([code, name]) => {
        return { value: code, label: `${code} (${name})` }
      })
      setShipperSpCodeOptionList(optionList || [])
      return
    }

    const result = await getCitySpCodeByCountryPostalCode(countryA2, postalCode)
    let spcodeSet = new Set()
    let m = { ...spCodeCityMap }
    result?.map(r => {
      if (!r.sp_code) return;
      spcodeSet.add(r.sp_code)
      let countryMap = m[countryA2] || {}
      let postalCodeMap = countryMap[postalCode] || {}
      let citySet = postalCodeMap[r.sp_code] || new Set()
      citySet.add(r.city)

      postalCodeMap[r.sp_code] = citySet
      countryMap[postalCode] = postalCodeMap
      m[countryA2] = countryMap
    })

    const spCodeOptionList = [...spcodeSet].map(spcode => { return { label: spcode, value: spcode } })
    setShipperSpCodeOptionList(spCodeOptionList)
    setSpCodeCityMap(m)
    spCodeOptionList[0] && form.setFieldValue("shipper_spcode", spCodeOptionList[0]?.value)

    refreshShipperCity(m)
    refreshPickupDate({ date: form.getFieldValue(["pickup", "pickup_date_dayjs"]) })
  }

  const refreshReceiverSpCodeAndCityOptionList = async () => {
    setReceiverSpCodeOptionList([])
    setReceiverCityOptionList([])
    form.setFieldValue("receiver_spcode", "")
    form.setFieldValue("receiver_city", "")

    const countryA2 = form.getFieldValue("receiver_country_a2")
    const postalCode = form.getFieldValue("receiver_postcode")?.trim(" ", "")

    if (!postalCode || postalCode == "" || postalCode == "N/A") {
      const optionList = spCodeMap[countryA2] && Object.entries(spCodeMap[countryA2]).map(([code, name]) => {
        return { value: code, label: `${code} (${name})` }
      })
      setReceiverSpCodeOptionList(optionList || [])
      return
    }

    const result = await getCitySpCodeByCountryPostalCode(countryA2, postalCode)

    let spcodeSet = new Set()
    let m = { ...spCodeCityMap }
    result?.map(r => {
      if (!r.sp_code) return;
      spcodeSet.add(r.sp_code)
      let countryMap = m[countryA2] || {}
      let postalCodeMap = countryMap[postalCode] || {}
      let citySet = postalCodeMap[r.sp_code] || new Set()
      citySet.add(r.city)

      postalCodeMap[r.sp_code] = citySet
      countryMap[postalCode] = postalCodeMap
      m[countryA2] = countryMap
    })

    const spCodeOptionList = [...spcodeSet].map(spcode => { return { label: spcode, value: spcode } })
    setReceiverSpCodeOptionList(spCodeOptionList)
    setSpCodeCityMap(m)
    spCodeOptionList[0] && form.setFieldValue("receiver_spcode", spCodeOptionList[0]?.value)

    refreshReceiverCity()
  }

  const refreshInvoiceCurrency = async (_vendor) => {
    const shouldDisableInvoiceCcy = (_vendor || vendor) == "fedex" && form.getFieldValue("shipper_country_a2") == "US"
    setIsInvoiceCcyDisabled(shouldDisableInvoiceCcy)

    if (!shouldDisableInvoiceCcy) return;

    form.setFieldValue(["invoice", "ccy"], "USD")
    setIsInvoiceCcyDisabled(true)
  }

  const getCitySpCodeByCountryPostalCode = async (countryCode, postalCode) => {
    if (!["US", "CA"].includes(countryCode)) {
      return []
    }

    let req = {
      "country_a2": countryCode,
      "postal_code": postalCode,
    }

    let resp = await addressService.listSpCity(req, "user");
    return resp || []
  }

  const fetchServicePointLocations = async () => {
    const receiverCity = form.getFieldValue("receiver_city");
    const receiverCountry = form.getFieldValue("receiver_country_a2");
    const receiverPostcode = form.getFieldValue("receiver_postcode");
    const receiverSpcode = form.getFieldValue("receiver_spcode");
    const receiverAddr = form.getFieldValue("receiver_addr");
    const receiverAddr2 = form.getFieldValue("receiver_addr_2");

    if (!receiverCountry || !receiverPostcode) {
      message.warning("Please fill in receiver country and postal code first");
      return;
    }

    setIsLoadingServicePoint(true);
    setServicePointList([]);
    setSelectedServicePoint(null);
    form.setFieldValue(["additional", "service_point"], undefined);

    try {
      const streetLines = [receiverAddr, receiverAddr2].filter(Boolean);
      const req = {
        partner: "fedex",
        address: {
          city: receiverCity || "",
          country_code: receiverCountry,
          postal_code: receiverPostcode,
          state_or_province_code: receiverSpcode || "",
          street_lines: streetLines.length > 0 ? streetLines : undefined,
        },
      };

      const resp = await addressService.listLocation(req, "user");
      if (resp && Array.isArray(resp)) {
        setServicePointList(resp.filter(item => item.locationType != "FEDEX_SELF_SERVICE_LOCATION"));
        if (resp.length === 0) {
          message.info("No service points found near this address");
        }
      } else {
        setServicePointList([]);
        message.error("Failed to fetch service points");
      }
    } catch (error) {
      console.error("Error fetching service points:", error);
      message.error("Failed to fetch service points");
      setServicePointList([]);
    } finally {
      setIsLoadingServicePoint(false);
    }
  };

  // Helper to refresh service points when receiver address changes (only if enabled)
  const refreshServicePointsIfEnabled = () => {
    if (isServicePointEnabled) {
      fetchServicePointLocations();
    }
  };

  /* Auto Fill */

  const autoFillShipperAddress = () => {
    const company = form.getFieldValue("shipper_company_name")
    const address = companyAddressMap[company]
    if (!address) return

    form.setFieldValue('shipper_name', address.name)
    form.setFieldValue('shipper_company_name', address.company)
    form.setFieldValue('shipper_addr', address.line_1)
    form.setFieldValue('shipper_addr_2', address.line_2)
    form.setFieldValue('shipper_street', address.street)
    form.setFieldValue('shipper_city', address.city)
    form.setFieldValue('shipper_country_a2', address.country_a2)
    form.setFieldValue('shipper_spcode', isSpCodeNotRequired(address.country_a2) ? "" : address.spcode)
    form.setFieldValue('shipper_postcode', address.postcode)
    setLastShipperPostcode(address.postcode)
    form.setFieldValue('shipper_is_residential', address.is_residential)
    form.setFieldValue('shipper_phone_no', digitsOnly(address.phone))
    form.setFieldValue('shipper_phone_country_code', address.phone_country)
    form.setFieldValue('shipper_email', address.email)
    refreshIsExport()

  }

  const autoFillReceiverAddress = () => {
    const company = form.getFieldValue("receiver_company_name")
    const address = companyAddressMap[company]
    if (!address) return

    form.setFieldValue('receiver_name', address.name)
    form.setFieldValue('receiver_company_name', address.company)
    form.setFieldValue('receiver_addr', address.line_1)
    form.setFieldValue('receiver_addr_2', address.line_2)
    form.setFieldValue('receiver_street', address.street)
    form.setFieldValue('receiver_city', address.city)
    form.setFieldValue('receiver_country_a2', address.country_a2)
    form.setFieldValue('receiver_spcode', isSpCodeNotRequired(address.country_a2) ? "" : address.spcode)
    form.setFieldValue('receiver_postcode', address.postcode)
    setLastReceiverPostcode(address.postcode)
    form.setFieldValue('receiver_is_residential', address.is_residential)
    form.setFieldValue('receiver_phone_no', digitsOnly(address.phone))
    form.setFieldValue('receiver_phone_country_code', address.phone_country)
    form.setFieldValue('receiver_email', address.email)
    refreshIsExport()
    refreshServicePointsIfEnabled()
  }

  const autoFillShipperPhoneCountry = () => {
    const countryA2 = form.getFieldValue("shipper_country_a2")
    const phoneCountryCode = phoneCountryMap[countryA2]
    form.setFieldValue('shipper_phone_country_code', phoneCountryCode)
  }

  const autoFillReceiverPhoneCountry = () => {
    const countryA2 = form.getFieldValue("receiver_country_a2")
    const phoneCountryCode = phoneCountryMap[countryA2]
    form.setFieldValue('receiver_phone_country_code', phoneCountryCode)
  }

  /* Update */

  const updateIsDocument = (v) => {
    setIsDocument(v)

    if (!!v) {
      form.setFieldValue(["tax_and_duty", "pay_by"], "consignee")
      setTndPayBy("consignee")

      const packageList = form.getFieldValue("packages")
      if (!packageList || packageList.length <= 0) {
        packageList = [{}]
      }
      let pkg = packageList[0]
      if (!pkg.weight) pkg.weight = 0.5
      if (!pkg.height) pkg.height = 10
      if (!pkg.length) pkg.length = 10
      if (!pkg.width) pkg.width = 10
      packageList[0] = pkg
      form.setFieldValue("packages", packageList)

      form.setFieldValue("spec_good_desc", vendor == "fedex" ? "Document for international business transaction" : "Document")

      updateInvoiceType("required")
      form.setFieldValue(["invoice", "invoice_number"], `${form.getFieldValue("shipme_acct_no")}${moment().unix().toString(36).toUpperCase()}`)
      form.setFieldValue(["invoice", "export_reason"], "INTERCOMPANYDATA")
      let invoiceProductList = form.getFieldValue(["invoice", "products"])
      if (!invoiceProductList || invoiceProductList.length <= 0) invoiceProductList = [{}]
      invoiceProductList[0] = {
        ...invoiceProductList[0],
        unit: 1,
        unit_measurement: 'PCS',
        desc: vendor == "ups" ? 'Document' : 'Document for international business transaction',
        unit_value: 1,
        weight: 0.5,
      }
      form.setFieldValue(["invoice", "products"], invoiceProductList)
    } else {
      form.setFieldValue("spec_good_desc", "")
    }
  }

  const updateInvoiceType = (invoiceType) => {
    form.setFieldValue(["invoice", "type"], invoiceType)

    setIsInvoiceNeeded(invoiceType == "required")
    setIsInvoiceSelfUpload(invoiceType == "self_upload")

    if (invoiceType != "self_upload") {
      let invoice = form.getFieldValue("invoice")
      delete invoice.upload_file_id
      form.setFieldValue("invoice", invoice)
    }
  }

  /* Initial Values */
  initialValues = initialValues || { ...defaultInitialValues }
  initialValues.shipme_acct_no = initialValues.shipme_acct_no || user.acct_no
  initialValues.pickup = { ...defaultPickup, is_needed: isPickupNeeded }

  const [lastShipperPostcode, setLastShipperPostcode] = useState(initialValues.shipper_postcode)
  const [lastReceiverPostcode, setLastReceiverPostcode] = useState(initialValues.receiver_postcode)

  /* Render */

  useEffect(() => {
    refreshPickupDate()
    if (userAddressList.length <= 0) refreshAddressList(user.acct_no)
    if (!userCustomer && !values) refreshCustomer(user.acct_no)
    refreshInvoiceCurrency()
    refreshAdditionalDocumentTypeOptionList(vendor)
  }, [])

  return (
    <>
      <Form
        form={form}
        initialValues={initialValues}
        onValuesChange={() => { setQuotation(null) }}
        rules={[{
          validator: async (_, values) => {
            if (!values.packages || values.packages.length < 1) {
              return Promise.reject(new Error('At least one package is required'));
            }
          },
        }]}
      >
        <Row gutter={16}>
          <Col xs={24} xl={16}>
            <Row gutter={16}>
              <Col xs={24} xl={12}>
                <Card title="Shipper Information (寄件信息)" bordered={false} className='mb-3 card-shadow'>
                  <Form.Item
                    label="Company (公司)"
                    name="shipper_company_name"
                    rules={[{ required: isExport != true || (userConfig?.is_company_name_editable), message: "required" }, ruleMax35]}
                    className='mb-2'
                  >
                    <AutoComplete
                      size='small'
                      disabled={isExport == true && (!userConfig?.is_company_name_editable)}
                      placeholder={isExport == true && (!userConfig?.is_company_name_editable) ? 'Will be auto filled' : ''}
                      options={[...shipperAddressCompanyOptionList, ...addressCompanyOptionList]}
                      onSelect={autoFillShipperAddress}
                    />
                  </Form.Item>

                  <Form.Item
                    label="Contact Name (聯絡人)"
                    name="shipper_name"
                    rules={[ruleRequired, ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>

                  <Form.Item
                    className='mb-2'
                  >
                    <Form.Item
                      label="Phone No. (電話)"
                      name="shipper_phone_country_code"
                      rules={[ruleRequired]}
                      style={{ display: 'inline-block', width: '70%' }}
                    >
                      <Select
                        showSearch
                        size='small'
                        options={phoneCountryCodeOptionList}
                        filterOption={(input, option) =>
                          option.value.toLowerCase().includes(input.toLowerCase()) ||
                          option.label.toLowerCase().includes(input.toLowerCase())
                        }
                      />
                    </Form.Item>
                    <Form.Item
                      name="shipper_phone_no"
                      rules={[ruleRequired, rulePhoneNo]}
                      normalize={digitsOnly}
                      style={{ display: 'inline-block', width: '30%' }}
                    >
                      <Input size='small' />
                    </Form.Item>
                  </Form.Item>

                  <Form.Item
                    label="Email (電郵)"
                    name="shipper_email"
                    rules={[ruleEmail]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>

                  <Form.Item
                    label="Country (國家)"
                    name="shipper_country_a2"
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Select showSearch size='small' options={countryOptionList} onChange={(value) => {
                      refreshShipperSpCodeAndCityOptionList()
                      refreshIsExport()
                      autoFillShipperPhoneCountry()
                      refreshInvoiceCurrency(null)
                      refreshPickupDate({ countryCode: value })
                    }} />
                  </Form.Item>

                  <Form.Item
                    label="Postal Code (郵區)"
                    name="shipper_postcode"
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Input size='small' placeholder="input 'N/A' if not applicable" onBlur={() => {
                      if (form.getFieldValue("shipper_postcode") == lastShipperPostcode) return
                      setLastShipperPostcode(form.getFieldValue("shipper_postcode"))
                      refreshShipperSpCodeAndCityOptionList()
                    }} />
                  </Form.Item>

                  <Form.Item
                    label="State/Province Code (州/省代碼)"
                    name="shipper_spcode"
                    rules={[]}
                    className='mb-2'
                  >
                    <AutoComplete
                      disabled={isShipperSpCodeDisabled}
                      placeholder={isShipperSpCodeDisabled ? "Not required" : "e.g. AL, CA, NY, etc."}
                      options={shipperSpCodeOptionList}
                      filterOption={autoCompleteOptionFilter}
                      onChange={() => {
                        refreshShipperCity()
                        refreshPickupDate({ date: form.getFieldValue(["pickup", "pickup_date_dayjs"]) })
                      }}
                    />
                  </Form.Item>

                  <Form.Item
                    label="City (城市)"
                    name="shipper_city"
                    rules={[ruleMax30, ruleOnlyAlphabetSpace, ruleFedexShipperCityMin3(vendor)]}
                    className='mb-2'
                  >
                    <AutoComplete
                      size='small'
                      options={shipperCityOptionList}
                    />
                  </Form.Item>

                  <Form.Item
                    label="Line 1 (地址 1)"
                    name="shipper_addr"
                    rules={[ruleRequired, ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' placeholder='Unit/Flat, Floor' />
                  </Form.Item>

                  <Form.Item
                    label="Line 2 (地址 2)"
                    name="shipper_addr_2"
                    rules={[ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' placeholder='Building/Block Number, Street' />
                  </Form.Item>

                  <Form.Item
                    label="Line 3 (地址 3)"
                    name="shipper_street"
                    rules={[ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>

                  <Form.Item
                    label="Residential Address (住宅地址)"
                    name="shipper_is_residential"
                    rules={[]}
                    className='mb-2'
                    valuePropName="checked"
                  >
                    <Checkbox />
                  </Form.Item>

                  <Form.Item
                    label="Reference (提貨參考)"
                    name="shipper_ref_no"
                    rules={[]}
                  >
                    <Input size='small' />
                  </Form.Item>
                </Card>
              </Col>

              <Col xs={24} xl={12}>
                <Card title="Receiver Information (收件信息)" bordered={false} className='mb-3 card-shadow'>
                  <Form.Item
                    label="Company (公司)"
                    name="receiver_company_name"
                    rules={[{ required: isExport != false || userConfig?.is_company_name_editable, message: "required" }, ruleMax35]}
                    className='mb-2'
                  >
                    <AutoComplete
                      size='small'
                      disabled={isExport == false && !userConfig?.is_company_name_editable}
                      placeholder={isExport == false && !userConfig?.is_company_name_editable ? 'Will be auto filled' : ''}
                      options={[...receiverAddressCompanyOptionList, ...addressCompanyOptionList]}
                      onSelect={autoFillReceiverAddress}
                    />
                  </Form.Item>

                  <Form.Item
                    label="Contact Name (聯絡人)"
                    name="receiver_name"
                    rules={[ruleRequired, ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>

                  <Form.Item
                    className='mb-2'
                  >
                    <Form.Item
                      label="Phone No. (電話)"
                      name="receiver_phone_country_code"
                      rules={[ruleRequired]}
                      style={{ display: 'inline-block', width: '70%' }}
                    >
                      <Select
                        showSearch
                        size='small'
                        options={phoneCountryCodeOptionList}
                        filterOption={(input, option) =>
                          option.value.toLowerCase().includes(input.toLowerCase()) ||
                          option.label.toLowerCase().includes(input.toLowerCase())
                        }
                      />
                    </Form.Item>
                    <Form.Item
                      name="receiver_phone_no"
                      rules={[ruleRequired, rulePhoneNo]}
                      normalize={digitsOnly}
                      style={{ display: 'inline-block', width: '30%' }}
                    >
                      <Input size='small' />
                    </Form.Item>
                  </Form.Item>

                  <Form.Item
                    label="Email (電郵)"
                    name="receiver_email"
                    rules={[ruleEmail]}
                    className='mb-2'
                  >
                    <Input />
                  </Form.Item>

                  <Form.Item
                    label="Country (國家)"
                    name="receiver_country_a2"
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Select showSearch size='small' options={countryOptionList} onChange={(value) => {
                      refreshReceiverSpCodeAndCityOptionList()
                      autoFillReceiverPhoneCountry()
                      refreshServicePointsIfEnabled()
                    }} />
                  </Form.Item>

                  <Form.Item
                    label="Postal Code (郵區)"
                    name="receiver_postcode"
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Input size='small' placeholder="input 'N/A' if not applicable" onBlur={() => {
                      if (form.getFieldValue("receiver_postcode") == lastReceiverPostcode) return
                      setLastReceiverPostcode(form.getFieldValue("receiver_postcode"))
                      refreshReceiverSpCodeAndCityOptionList()
                      refreshServicePointsIfEnabled()
                    }} />
                  </Form.Item>

                  <Form.Item
                    label="State/Province Code (州/省代碼)"
                    name="receiver_spcode"
                    rules={[]}
                    className='mb-2'
                  >
                    <AutoComplete
                      disabled={isReceiverSpCodeDisabled}
                      placeholder={isReceiverSpCodeDisabled ? "Not required" : "e.g. AL, CA, NY, etc."}
                      options={receiverSpCodeOptionList}
                      filterOption={autoCompleteOptionFilter}
                      onChange={() => {
                        refreshReceiverCity()
                        refreshServicePointsIfEnabled()
                      }}
                    />
                  </Form.Item>

                  <Form.Item
                    label="City (城市)"
                    name="receiver_city"
                    rules={[ruleMax30, ruleOnlyAlphabetSpace, ruleFedexReceiverCityMin3(vendor)]}
                    className='mb-2'
                  >
                    <AutoComplete
                      size='small'
                      options={receiverCityOptionList}
                      onBlur={refreshServicePointsIfEnabled}
                    />
                  </Form.Item>

                  <Form.Item
                    label="Line 1 (地址 1)"
                    name="receiver_addr"
                    rules={[ruleRequired, ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' placeholder='Unit/Flat, Floor' onBlur={refreshServicePointsIfEnabled} />
                  </Form.Item>

                  <Form.Item
                    label="Line 2 (地址 2)"
                    name="receiver_addr_2"
                    rules={[ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' placeholder='Building/Block Number, Street' onBlur={refreshServicePointsIfEnabled} />
                  </Form.Item>

                  <Form.Item
                    label="Line 3 (地址 3)"
                    name="receiver_street"
                    rules={[ruleMax35]}
                    className='mb-2'
                  >
                    <Input size='small' onBlur={refreshServicePointsIfEnabled} />
                  </Form.Item>

                  <Form.Item
                    label="Residential Address (住宅地址)"
                    name="receiver_is_residential"
                    rules={[]}
                    className='mb-2'
                    valuePropName="checked"
                  >
                    <Checkbox size='small' />
                  </Form.Item>
                </Card>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col xs={24}>
                <Card
                  title={`Packages (KG / CM)`}
                  bordered={false}
                  className='mb-3 card-shadow'
                >
                  <Form.List
                    name="packages"
                    rules={[]}
                  >
                    {(fields, { add, remove }) => (<>
                      <Table
                        className='mb-3'
                        scroll={{ x: true }}
                        pagination={false}
                        dataSource={fields}
                        columns={[
                          {
                            title: '',
                            key: 'delete',
                            render: (_, field) => <MinusCircleOutlined onClick={() => remove(field.name)} />,
                          },
                          {
                            title: 'No.',
                            key: 'no.',
                            render: (_, field) => (<>{field.name + 1}</>),
                          },
                          {
                            title: 'Weight (重)',
                            key: 'weight',
                            render: (_, field) => (
                              <Form.Item
                                {...field}
                                name={[field.name, 'weight']}
                                rules={[rulePositiveNum]}
                                className='mb-2'
                              >
                                <InputNumber size='small' />
                              </Form.Item>
                            )
                          },
                          {
                            title: 'Length (長)',
                            key: 'length',
                            render: (_, field) => (
                              <Form.Item
                                {...field}
                                name={[field.name, 'length']}
                                rules={[rulePositiveNum]}
                                className='mb-2'
                              >
                                <InputNumber size='small' />
                              </Form.Item>
                            )
                          },
                          {
                            title: 'Width (闊)',
                            key: 'width',
                            render: (_, field) => (
                              <Form.Item
                                {...field}
                                name={[field.name, 'width']}
                                rules={[rulePositiveNum]}
                                className='mb-2'
                              >
                                <InputNumber size='small' />
                              </Form.Item>
                            )
                          },
                          {
                            title: 'Height (高)',
                            key: 'height',
                            render: (_, field) => (
                              <Form.Item
                                {...field}
                                name={[field.name, 'height']}
                                rules={[rulePositiveNum]}
                                className='mb-2'
                              >
                                <InputNumber size='small' />
                              </Form.Item>
                            )
                          },
                          {
                            title: 'Quantity (數量)',
                            key: 'quantity',
                            render: (_, field) => (
                              <Form.Item
                                {...field}
                                name={[field.name, 'quantity']}
                                rules={[rulePositiveInt]}
                                className='mb-2'
                              >
                                <InputNumber size='small' />
                              </Form.Item>
                            )
                          },
                        ]}
                      />
                      <Form.Item>
                        <Button type="dashed" onClick={() => {
                          add({ quantity: 1 })
                        }} block icon={<PlusOutlined />}>
                          Add Product
                        </Button>
                      </Form.Item>
                    </>)}
                  </Form.List>
                </Card>
              </Col>
              <Col xs={24}>
                <Card title="Commercial Invoice" bordered={false} className='mb-3 card-shadow'>
                  <div className="row mb-2">
                    <div className="col-xxl-12 col-xl-12 col-lg-12">
                      <Form.Item
                        name={["invoice", "type"]}
                        rules={[]}
                      >
                        <Radio.Group onChange={(e) => { updateInvoiceType(e.target.value) }}>
                          <Radio.Button value="" disabled={isDocument}>No Need</Radio.Button>
                          <Radio.Button value="required">Official</Radio.Button>
                          <Radio.Button value="self_upload" disabled={isDocument || (vendor == 'ups' && !isExport)}>Upload</Radio.Button>
                        </Radio.Group>
                      </Form.Item>
                    </div>
                  </div>

                  {isInvoiceSelfUpload ? <>
                    <Form.Item name={["invoice", "file"]} rules={[ruleRequired]}>
                      <Upload.Dragger
                        accept='.pdf'
                        maxCount={1}
                        beforeUpload={(file) => {
                          // only allow max 10mb file
                          const isFileSizeAllowed = file.size / 1024 / 1024 < 10;
                          if (!isFileSizeAllowed) {
                            message.error('File must smaller than 10MB');
                            return Upload.LIST_IGNORE;
                          }

                          setSelfUploadInvoice(file)
                          return false; // Return false to prevent automatic upload
                        }}
                      >
                        <p className="ant-upload-drag-icon">
                          <InboxOutlined />
                        </p>
                        <p className="ant-upload-text">Click or drag file to this area to upload</p>
                        <p className="ant-upload-hint">
                          Upload your commercial invoice PDF here
                        </p>
                      </Upload.Dragger>
                    </Form.Item>
                    <br />
                  </> : <></>}

                  {isInvoiceNeeded || !!VENDOR[vendor].isCommercialInvoiceRequired ? <>
                    <Form.Item
                      label="Inovice No. (發票號)"
                      name={["invoice", "invoice_number"]}
                      rules={[]}
                      className='mb-2'
                    >
                      <Input size='small' />
                    </Form.Item>
                    <Form.Item
                      label="Export Reason (原因)"
                      name={["invoice", "export_reason"]}
                      rules={[]}
                      className='mb-2'
                    >
                      <Select
                        showSearch
                        size='small'
                        options={[
                          { value: "SALE", label: "SALE" },
                          { value: "GIFT", label: "GIFT" },
                          { value: "SAMPLE", label: "SAMPLE" },
                          { value: "RETURN", label: "RETURN" },
                          { value: "REPAIR", label: "REPAIR" },
                          { value: "INTERCOMPANYDATA", label: "INTER COMPANY DATA" },
                          { value: "OTHER", label: "OTHER" },
                        ]}
                      />
                    </Form.Item>
                    <Form.Item
                      label="Currency (貨幣)"
                      name={["invoice", "ccy"]}
                      rules={[]}
                      className='mb-2'
                    >
                      <Select
                        showSearch
                        size='small'
                        options={currencyOptionList}
                        disabled={isInvoiceCcyDisabled}
                      />
                    </Form.Item>
                    <Form.Item
                      label="VAT No."
                      name={["invoice", "vat"]}
                      rules={[]}
                      className='mb-2'
                    >
                      <Input size='small' />
                    </Form.Item>
                    <Form.Item
                      label="VAT No. Country"
                      name={["invoice", "vat_country"]}
                      rules={[ruleVatRequired(form)]}
                      className='mb-2'
                    >
                      <Select showSearch size='small' options={countryOptionList} />
                    </Form.Item>
                    <Form.Item
                      label="EORI"
                      name={["invoice", "eori"]}
                      rules={[]}
                      className='mb-2'
                    >
                      <Input size='small' />
                    </Form.Item>
                    <Form.Item
                      label="EORI Country"
                      name={["invoice", "eori_country"]}
                      rules={[ruleEoriRequired(form)]}
                      className='mb-2'
                    >
                      <Select showSearch size='small' options={countryOptionList} />
                    </Form.Item>
                    <Form.List
                      name={["invoice", "products"]}
                      rules={[]}
                    >
                      {(fields, { add, remove }, { errors }) => (<>
                        <Table
                          className='mb-3'
                          scroll={{ x: true }}
                          pagination={false}
                          dataSource={fields}
                          columns={[
                            {
                              title: '',
                              key: 'delete',
                              render: (_, field) => <MinusCircleOutlined onClick={() => remove(field.name)} />,
                            },
                            {
                              title: 'Unit (數量)',
                              key: 'unit',
                              render: (_, field) => (
                                <Form.Item
                                  {...field}
                                  name={[field.name, 'no_of_unit']}
                                  rules={[rulePositiveNum]}
                                >
                                  <InputNumber size='small' />
                                </Form.Item>
                              )
                            },
                            {
                              title: 'U/M (單位)',
                              key: 'unit_measurement',
                              className: 'table-column-150',
                              render: (_, field) => (
                                <Form.Item
                                  {...field}
                                  name={[field.name, 'unit_measurement']}
                                  rules={[ruleRequired]}
                                >
                                  <Select
                                    showSearch
                                    size='small'
                                    filterOption={(input, option) =>
                                      option.value.toLowerCase().includes(input.toLowerCase()) ||
                                      option.label.toLowerCase().includes(input.toLowerCase())
                                    }
                                    options={COMMERCIAL_INVOICE_UNIT_OPTION_MAP[vendor]}
                                  />
                                </Form.Item>
                              )
                            },
                            {
                              title: 'Total Weight (總重) /KG',
                              key: 'weight',
                              render: (_, field) => (
                                <Form.Item
                                  {...field}
                                  name={[field.name, 'weight']}
                                  rules={[rulePositiveNum, ruleCommodityWeight]}
                                  dependencies={['packages', ['invoice', 'products']]}
                                >
                                  <InputNumber size='small' />
                                </Form.Item>
                              )
                            },
                            {
                              title: 'Description (產品描述)',
                              key: 'desc',
                              render: (_, field) => (
                                <Form.Item
                                  {...field}
                                  name={[field.name, 'desc']}
                                  rules={[ruleRequired, ruleCommodityDescriptionMin3]}
                                >
                                  <Input.TextArea size='small' autoSize />
                                </Form.Item>
                              )
                            },
                            {
                              title: 'HS Code (海關編碼)',
                              key: 'hs_code',
                              render: (_, field) => (
                                <Form.Item
                                  {...field}
                                  name={[field.name, 'hs_code']}
                                  rules={[ruleHsCode]}
                                >
                                  <Input size='small' />
                                </Form.Item>
                              )
                            },
                            {
                              title: 'C/T/O (原產地)',
                              key: 'origin_country_a2',
                              render: (_, field) => (
                                <Form.Item
                                  {...field}
                                  name={[field.name, 'origin_country_a2']}
                                  rules={[ruleRequired]}
                                >
                                  <Select showSearch size='small' options={countryOptionList} />
                                </Form.Item>
                              )
                            },
                            {
                              title: 'Unit Value (單價)',
                              key: 'unit_value',
                              render: (_, field) => (
                                <Form.Item
                                  {...field}
                                  name={[field.name, 'unit_value']}
                                  rules={[rulePositiveNum]}
                                >
                                  <InputNumber />
                                </Form.Item>
                              )
                            },
                          ]}
                        />
                        <Form.Item>
                          <Button type="dashed" onClick={() => {
                            add()
                          }} block icon={<PlusOutlined />}>
                            Add Product
                          </Button>
                        </Form.Item>
                      </>)}
                    </Form.List>
                  </> : <></>}

                  {additionalDocumentTypeOptionList.length > 0 && (isInvoiceNeeded || isInvoiceSelfUpload) ? <>
                    {/* Header */}
                    <br />
                    <h4 className='mb-2'>Additional Documents</h4>
                    <Form.List
                      name={["additional", "upload"]}
                      rules={[]}
                    >
                      {(fields, { add, remove }) => (
                        <>
                          {fields.map((field, index) => (
                            <div key={field.key} style={{ marginBottom: 16, padding: 16, }}>
                              <Row gutter={16}>
                                <Col xs={24}>
                                  <Form.Item
                                    {...field}
                                    name={[field.name, 'type']}
                                    rules={[ruleRequired]}
                                    noStyle
                                  >
                                    <Input type="hidden" value={"OTHER"} />
                                  </Form.Item>
                                  <Form.Item
                                    {...field}
                                    name={[field.name, 'files']}
                                    rules={[]}
                                    className='mb-2'
                                  >
                                    <Upload.Dragger
                                      accept='.pdf,.jpg,.jpeg,.png'
                                      multiple
                                      beforeUpload={(file) => {
                                        // only allow max 10mb file
                                        const isFileSizeAllowed = file.size / 1024 / 1024 < 10;
                                        if (!isFileSizeAllowed) {
                                          message.error('File must smaller than 10MB');
                                          return Upload.LIST_IGNORE;
                                        }

                                        return false; // Return false to prevent automatic upload
                                      }}
                                      onRemove={(file) => {
                                      }}
                                    >
                                      <p className="ant-upload-drag-icon">
                                        <InboxOutlined />
                                      </p>
                                      <p className="ant-upload-text">Click or drag files to this area to upload</p>
                                      <p className="ant-upload-hint">
                                        Support PDF, JPG, PNG (Max 10MB per file). Multiple files allowed.
                                      </p>
                                    </Upload.Dragger>
                                  </Form.Item>
                                </Col>
                              </Row>
                            </div>
                          ))}
                        </>
                      )}
                    </Form.List>
                  </> : <></>}
                </Card>
              </Col>
            </Row>
          </Col>
          <Col xs={24} xl={8}>
            <Card bordered={false} className='mb-3 card-shadow'>
              <Form.Item
                label={accountNoLabel}
                name="shipme_acct_no"
                rules={[ruleRequired, ruleShipmeAcctNo]}
              >
                <Input disabled={userConfig?.allow_other_shipme_acct != true} onBlur={() => {
                  const acctNo = form.getFieldValue("shipme_acct_no")
                  refreshAddressList(acctNo)
                  refreshCustomer(acctNo)
                }} />
              </Form.Item>
            </Card>
            <Card
              title="Service 服務"
              bordered={false}
              className='mb-3 card-shadow'
            >
              <Form.Item
                label="Document (文件)"
                name={["additional", "is_document"]}
                className='mb-2'
                valuePropName="checked"
              >
                <Checkbox size='small' onChange={(e) => { updateIsDocument(e.target.checked) }} />
              </Form.Item>

              <Form.Item
                label="Shipment (運輸)"
                name="vendor_service"
                rules={[ruleRequired]}
                className='mb-2'
              >
                <Select
                  showSearch
                  size='small'
                  options={allowedVendorServiceOptionList}
                  onChange={(value) => {
                    const _vendor = value.split(';')[0]
                    setVendor(_vendor);
                    refreshPickupDate({ pickupVendor: _vendor })
                    refreshInvoiceCurrency(_vendor)
                    refreshAdditionalDocumentTypeOptionList(_vendor)
                    if (['dhl'].includes(_vendor)) form.setFieldsValue({ shipper_company_name: null });
                    const products = form.getFieldValue(['invoice', 'products']) || [];
                    const updatedProducts = products.map(product => ({ ...product, unit_measurement: undefined }));
                    form.setFieldsValue({ invoice: { products: updatedProducts } });
                    // Reset service point when vendor changes
                    if (_vendor !== 'fedex') {
                      setIsServicePointEnabled(false);
                      setServicePointList([]);
                      setSelectedServicePoint(null);
                      form.setFieldValue(["additional", "service_point"], undefined);
                    }
                  }} />
              </Form.Item>

              {vendor === "fedex" && (
                <>
                  <Form.Item
                    label="Package Type (包裝類型)"
                    name={["additional", "package_type"]}
                    className='mb-2'
                  >
                    <Select
                      size='small'
                      options={Object.entries(VENDOR_MAP.fedex.package_type_map).map(([value, obj]) => ({
                        value: value,
                        label: obj.name,
                      }))}
                    />
                  </Form.Item>

                  <Form.Item
                    label="Service Point (自取點)"
                    className='mb-2'
                  >
                    <Checkbox
                      checked={isServicePointEnabled}
                      onChange={(e) => {
                        setIsServicePointEnabled(e.target.checked);
                        if (e.target.checked) {
                          fetchServicePointLocations();
                          // Set signature to "Not Required" when service point is enabled
                          form.setFieldValue("signature_type", "");
                          setSignatureType("");
                        } else {
                          setServicePointList([]);
                          setSelectedServicePoint(null);
                          form.setFieldValue(["additional", "service_point"], undefined);
                        }
                      }}
                    >
                      Deliver to FedEx Service Point
                    </Checkbox>
                  </Form.Item>

                  {isServicePointEnabled && (
                    <>
                      <Form.Item
                        label="Select Location (選擇地點)"
                        labelCol={{ span: 24 }}
                        name={["additional", "service_point"]}
                        rules={[ruleRequired]}
                        className='mb-2'
                      >
                        <Select
                          showSearch
                          size='small'
                          style={{ width: '100%' }}
                          loading={isLoadingServicePoint}
                          placeholder={isLoadingServicePoint ? "Loading locations..." : "Select a service point"}
                          onChange={(value) => {
                            const location = servicePointList.find(loc => loc.locationId === value);
                            setSelectedServicePoint(location);
                            // reset signature type
                            form.setFieldValue("signature_type", "");
                            setSignatureType("");
                          }}
                          options={servicePointList.map((location) => {
                            const addr = location.contactAndAddress?.address;
                            const displayName = location.contactAndAddress?.addressAncillaryDetail?.displayName || location.locationType;
                            const companyName = location.contactAndAddress?.contact?.companyName;
                            const address = addr ? `${addr.streetLines?.[0] || ''}, ${addr.city}, ${addr.stateOrProvinceCode} ${addr.postalCode}` : '';
                            const distance = location.distance ? `${location.distance.value} ${location.distance.units}` : '';
                            return {
                              value: location.locationId,
                              label: `${displayName}${companyName ? ` - ${companyName}` : ''} | ${address} (${distance})`,
                            };
                          })}
                          notFoundContent={isLoadingServicePoint ? "Loading..." : "No service points found"}
                          dropdownStyle={{ maxWidth: '100%' }}
                        />
                      </Form.Item>
                      {selectedServicePoint && (
                        <div style={{ marginBottom: 16, fontSize: 12, color: '#666', marginTop: -8 }}>
                          <div><strong>{selectedServicePoint.contactAndAddress?.addressAncillaryDetail?.displayName}</strong></div>
                          {selectedServicePoint.contactAndAddress?.contact?.companyName && (
                            <div>{selectedServicePoint.contactAndAddress.contact.companyName}</div>
                          )}
                          <div>
                            {selectedServicePoint.contactAndAddress?.address?.streetLines?.join(', ')}, {selectedServicePoint.contactAndAddress?.address?.city}, {selectedServicePoint.contactAndAddress?.address?.stateOrProvinceCode} {selectedServicePoint.contactAndAddress?.address?.postalCode}
                          </div>
                          {selectedServicePoint.storeHours?.[0] && (
                            <div>Hours: {selectedServicePoint.storeHours[0].operationalHoursType === 'OPEN_BY_HOURS'
                              ? `${selectedServicePoint.storeHours[0].operationalHours?.begins} - ${selectedServicePoint.storeHours[0].operationalHours?.ends}`
                              : selectedServicePoint.storeHours[0].operationalHoursType}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              <Form.Item
                label="Tax Paid By (稅金支付)"
                name={["tax_and_duty", "pay_by"]}
                rules={[ruleRequired]}
                className='mb-2'
              >
                <Select
                  showSearch
                  size='small'
                  options={[
                    { value: "shipper", label: "Shipper" },
                    { value: "consignee", label: "Consignee" },
                    { value: "third_party", label: "3rd Party" },
                  ]}
                  onChange={(value) => setTndPayBy(value)}
                  disabled={isDocument}
                />
              </Form.Item>

              {
                ["ups"].includes(vendor) ? <Form.Item
                  label={
                    <>
                      <Popover placement="topLeft" content={
                        <p>
                          Required by UPS Global Tax Information. <br />
                          B2B sends the consignee as business; <br />
                          B2C sends the consignee as consumer/customer.
                        </p>
                      }>
                        <InfoCircleOutlined />
                      </Popover>&nbsp;
                      Business Indicator (B2B/B2C)
                    </>
                  }
                  name={["tax_and_duty", "business_indicator"]}
                  rules={[ruleRequired]}
                  className='mb-2'
                >
                  <Select
                    showSearch
                    size='small'
                    options={UPS_BUSINESS_INDICATOR_OPTION_LIST}
                  />
                </Form.Item> : null
              }

              {
                tnd_pay_by == 'consignee' ? <>
                  <Form.Item
                    label="Tax Account (稅金支付賬號)"
                    name={["tax_and_duty", "pay_by_acct"]}
                    rules={[]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>
                  <Form.Item
                    label="Postal Code (支付方郵區)"
                    name={["tax_and_duty", "consignee_postcode"]}
                    rules={[ruleRequiredWhenConsigneeAccountExists(form)]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>
                </> : null
              }

              {
                tnd_pay_by == 'third_party' ? <>
                  <Form.Item
                    label="Tax Account (稅金支付賬號)"
                    name={["tax_and_duty", "pay_by_acct"]}
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>
                  <Form.Item
                    label="Third Party Company (第三方公司名稱)"
                    name={["tax_and_duty", "third_party_company"]}
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>
                  <Form.Item
                    label="Third Party Country (第三方公司國家)"
                    name={["tax_and_duty", "third_party_country_a2"]}
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Select showSearch size='small' options={countryOptionList} />
                  </Form.Item>
                  <Form.Item
                    label="Third Party Postal Code (第三方公司郵區)"
                    name={["tax_and_duty", "third_party_postcode"]}
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <Input size='small' />
                  </Form.Item>
                </> : null
              }

              <Form.Item
                label="Goods Description (商品名稱/說明)"
                name="spec_good_desc"
                rules={[ruleRequired]}
                labelCol={{ span: 24 }}
                className='mb-2'
              >
                <Input.TextArea size='small' />
              </Form.Item>


              {
                ["ups"].includes(vendor) ? <Form.Item
                  label={
                    <>
                      <Popover placement="topLeft" content={
                        <p>
                          'Direct Delivery Only' shipments are only <br />
                          delivered to the address on the shipping <br />
                          label and may not be rerouted, redirected <br />
                          or delivered to an alternate address.
                        </p>
                      }>
                        <InfoCircleOutlined />
                      </Popover>&nbsp;
                      Direct Delivery Only
                    </>
                  }
                  name="is_direct_delivery_only"
                  rules={[]}
                  className='mb-2'
                  valuePropName="checked"
                >
                  <Checkbox size='small' />
                </Form.Item> : <></>
              }

              <Form.Item
                label="Signature (簽收)"
                name="signature_type"
                rules={[]}
                className='mb-2'
              >
                <Select
                  showSearch
                  size='small'
                  disabled={isServicePointEnabled}
                  onChange={(value) => {
                    setSignatureType(value);
                  }}
                  value={signatureType}
                  placeholder={isServicePointEnabled ? "Not applicable for Service Point" : "Select signature type"}
                  options={isServicePointEnabled ? [
                    { value: "", label: "Not Required" },
                  ] : [
                    { value: "", label: "Not Required" },
                    { value: "1", label: "Signature Required" },
                    { value: "2", label: "Adult Signature Required" },
                  ]} />
              </Form.Item>

              <Form.Item
                label="IOSS No."
                name="ioss_no"
                rules={[]}
                className='mb-2'
              >
                <Input size='small' placeholder='e.g. IMDE123456789' />
              </Form.Item>

              {
                ["fedex"].includes(vendor) && ["US"].includes(shipperCountryA2) ? <>
                  <Form.Item
                    label={
                      <>
                        <Popover placement="topLeft" content={
                          <p>
                            EEI is data filed through the Automated <br />
                            Export System (AES) for goods shipped from <br />
                            the U.S. to a foreign country, including <br />
                            information about the sender, receiver, <br />
                            and the exported goods. It is used by the <br />
                            Census Bureau for trade statistics and by <br />
                            CBP and BIS for export regulation compliance.
                          </p>
                        }>
                          <InfoCircleOutlined />
                        </Popover>&nbsp;
                        EEI No.
                      </>
                    }
                    name={["additional", "eei_no"]}
                    rules={[ruleEeiRequired(vendor, form)]}
                    className='mb-2'
                  >
                    <Input size='small' placeholder='X20220714987654' />
                  </Form.Item>
                  <Form.Item
                    label="EEI Statement Type"
                    name={["additional", "eei_statement_type"]}
                    rules={[ruleEeiRequired(vendor, form)]}
                    className='mb-2'
                  >
                    <Select showSearch size='small' options={[
                      { value: "DEPARTMENT_OF_COMMERCE", label: "Deparment of Commerce" },
                      { value: "DEPARTMENT_OF_STATE", label: "Department of State" },
                    ]} />
                  </Form.Item>
                </> : <></>
              }

              <>
                  <Form.Item
                    label="Lithium Cells/Batteries"
                    name={["additional", "lithium_cells"]}
                    rules={[]}
                    className='mb-2'
                  />
                  <Form.Item
                    label="PI966 - Sec II: packed with equipment"
                    name={["additional", "pi966", "is_required"]}
                    rules={[]}
                    className='mb-2'
                    valuePropName="checked"
                    style={{ display: 'inline-block', marginRight: '10px' }}
                  >
                    <Checkbox onChange={(e) => {
                      setIsPi966(e.target.checked)
                      if (e.target.checked) prefixLithiumDescriptions(LITHIUM_DESCRIPTION_PREFIX.PI966)
                      else removeLithiumDescription(LITHIUM_DESCRIPTION_PREFIX.PI966)
                    }} />
                  </Form.Item>
                  <Form.Item
                    name={["additional", "pi966", "packages"]}
                    rules={isPi966 ? [ruleRequired] : []}
                    className='mb-2'
                    style={{ display: 'inline-block' }}
                  >
                    <Input size='small' placeholder='Quantity of Package' />
                  </Form.Item>
                  <br />
                  <Form.Item
                    label="PI967 - Sec II: contained in equipment"
                    name={["additional", "pi967", "is_required"]}
                    rules={[]}
                    className='mb-2'
                    valuePropName="checked"
                    style={{ display: 'inline-block', marginRight: '10px' }}
                  >
                    <Checkbox onChange={(e) => {
                      setIsPi967(e.target.checked)
                      if (e.target.checked) prefixLithiumDescriptions(LITHIUM_DESCRIPTION_PREFIX.PI967)
                      else removeLithiumDescription(LITHIUM_DESCRIPTION_PREFIX.PI967)
                    }} />
                  </Form.Item>
                  <Form.Item
                    name={["additional", "pi967", "packages"]}
                    rules={isPi967 ? [ruleRequired] : []}
                    className='mb-2'
                    style={{ display: 'inline-block' }}
                  >
                    <Input size='small' placeholder='Quantity of Package' />
                  </Form.Item>
              </>
            </Card>

            {isPickupAvailable ?
              <Card title="Pickup" bordered={false} className='mb-3 card-shadow'>
                <Form.Item
                  label="Schedule Pickup (預約取件)"
                  name={["pickup", "is_needed"]}
                  rules={[]}
                  className='mb-2'
                  valuePropName="checked"
                >
                  <Checkbox onChange={(e) => { setIsPickupNeeded(e.target.checked) }} />
                </Form.Item>


                {isPickupNeeded ? <>
                  <Form.Item
                    label="Date (日期)"
                    name={["pickup", "pickup_date_dayjs"]}
                    rules={[ruleRequired]}
                    className='mb-2'
                  >
                    <DatePicker
                      size='small'
                      allowClear={false}
                      disabledDate={isPickupDateDisabled}
                      onChange={(date) => { refreshPickupDate({ date: date }) }}
                    />
                  </Form.Item>
                  <Form.Item
                    label="From"
                    name={["pickup", "ready_time_dayjs"]}
                    rules={[ruleRequired]}
                    className='mb-2'
                    style={{ display: 'inline-block', width: '45%' }}
                  >
                    <TimePicker
                      size='small'
                      onChange={(time) => { form.setFieldValue(["pickup", "close_time_dayjs"], time.add(getPickupRule(vendor).windowMinutes, 'minute')) }}
                      minuteStep={15}
                      format="HH:mm"
                      disabledTime={() => {
                        return {
                          disabledHours: () => allowedTime ? Array.from({ length: allowedTime.hour() }, (_, i) => i) : [],
                        }
                      }}
                    />
                  </Form.Item>
                  <Form.Item
                    style={{ display: 'inline-block', width: '5%' }}
                  />
                  <Form.Item
                    label="Till (至)"
                    name={["pickup", "close_time_dayjs"]}
                    rules={[ruleRequired]}
                    className='mb-2'
                    style={{ display: 'inline-block', width: '50%' }}
                  >
                    <TimePicker
                      size='small'
                      minuteStep={15}
                      format="HH:mm"
                      disabled={true}
                    />
                  </Form.Item>
                  <Form.Item
                    label="Pickup Point (取貨地點)"
                    name={["pickup", "pickup_point"]}
                    rules={[]}
                    className='mb-2'
                  >
                    <Select
                      showSearch
                      size='small'
                      options={[
                        { value: "reception", label: "Reception" },
                        { value: "lobby", label: "Lobby" },
                      ]}
                    />
                  </Form.Item>
                  <Form.Item
                    label="Courtier Instruction (取貨指引)"
                    name={["pickup", "instructions"]}
                    rules={[]}
                    className='mb-2'
                    labelCol={{ span: 24 }}
                  >
                    <Input.TextArea size='small' />
                  </Form.Item>
                </> : null}
              </Card> : null
            }

            <Button
              block
              disabled={isSavingDraft || isQuoting}
              loading={isSavingDraft}
              onClick={saveDraft}
              className='mb-3'
            >
              Save Draft
            </Button>

            <Button
              type="primary"
              block
              disabled={isQuoting || isSavingDraft}
              onClick={async () => {
                setQuotation(null);
                setIsQuoting(true);

                try {
                  // check form is valid
                  const isValid = await validateForm()
                  if (!isValid) return;

                  // confirm unit value sum
                  if (!!VENDOR[vendor].isCommercialInvoiceRequired) {
                    const confirmed = !isInvoiceNeeded ? await Confirm({
                      title: 'Confirm Unit Value!',
                      content: <>Please confirm the sum of unit values filled as same as the hardcopy you are going to submit.</>
                    }) : isInvoiceSelfUpload ? await Confirm({
                      title: 'Confirm Unit Value!',
                      content: <>Please confirm the sum of unit values filled as same as you uploaded.</>
                    }) : true;
                    if (!confirmed) return
                  }

                  const order = {
                    ...form.getFieldsValue(),
                    pickup: preparePickup(),
                  }
                  if (!!order.invoice?.file) delete order.invoice.file

                  if (isServicePointEnabled && selectedServicePoint) {
                    order.service_point = {
                      location_id: selectedServicePoint.locationId,
                      location_type: selectedServicePoint.locationType,
                      company_name: selectedServicePoint.contactAndAddress?.contact?.companyName,
                      display_name: selectedServicePoint.contactAndAddress?.addressAncillaryDetail?.displayName,
                      address: {
                        street_lines: selectedServicePoint.contactAndAddress?.address?.streetLines,
                        city: selectedServicePoint.contactAndAddress?.address?.city,
                        state_or_province_code: selectedServicePoint.contactAndAddress?.address?.stateOrProvinceCode,
                        postal_code: selectedServicePoint.contactAndAddress?.address?.postalCode,
                        country_code: selectedServicePoint.contactAndAddress?.address?.countryCode,
                      },
                    }
                  }

                  const resp = await shipmentOrderService.quoteAndSaveDraft({
                    draftId: draftOrderId,
                    order: order,
                  })
                  if (!!resp?.order?.id) setDraftOrderId(resp.order.id)
                  const q = resp?.quotation
                  if (!!q?.error?.message) {
                    message.error(q.error?.message)
                    return
                  }
                  setQuotation(q)
                } finally {
                  setIsQuoting(false)
                }
              }
              }
              className='mb-3'
            >
              Quote
            </Button>


            {
              quotation ? <>
                <Card title="Quotation (報價)" bordered={false} className='mb-3 card-shadow'>
                  <Descriptions
                    bordered
                    column={1}
                    size='small'
                  >
                    <Descriptions.Item label="Ship on">{moment(new Date()).format('DD MMM YYYY')}</Descriptions.Item>
                    <Descriptions.Item label="Chargeable Weight">{quotation.weight?.billable} {quotation.unit?.weight}</Descriptions.Item>
                    <Descriptions.Item label="Estimated Price (Total)"><strong>{quotation.price} {quotation.unit?.currency}</strong></Descriptions.Item>
                    <Descriptions.Item label="> (Base)">{quotation.breakdown?.base}</Descriptions.Item>
                    <Descriptions.Item label="> (Fuel Surcharge)">{quotation.breakdown?.fuel}</Descriptions.Item>
                    <Descriptions.Item label="> (Demand Surcharge)">{quotation.breakdown?.pss}</Descriptions.Item>
                    {(quotation.breakdown?.service_list || []).map((service) => {
                      return <Descriptions.Item label={`> (${service?.name})`}>{service?.price}</Descriptions.Item>
                    })}
                  </Descriptions>
                </Card>

                <Popconfirm
                  title="Confirm:"
                  description="If you accept the quotation provided, you may proceed with placing the order."
                  open={open}
                  placement="bottom"
                  onConfirm={async () => {
                    setIsCreatingOrder(true);

                    try {
                      const isValid = await validateForm()
                      if (isValid) {
                        let v = { ...form.getFieldsValue(), pickup: preparePickup() };
                        if (!!v.invoice?.file) delete v.invoice.file;
                        v.quotationPriceAmt = quotation?.priceAmt

                        // Add service point data if enabled
                        if (isServicePointEnabled && selectedServicePoint) {
                          v.service_point = {
                            location_id: selectedServicePoint.locationId,
                            location_type: selectedServicePoint.locationType,
                            company_name: selectedServicePoint.contactAndAddress?.contact?.companyName,
                            display_name: selectedServicePoint.contactAndAddress?.addressAncillaryDetail?.displayName,
                            address: {
                              street_lines: selectedServicePoint.contactAndAddress?.address?.streetLines,
                              city: selectedServicePoint.contactAndAddress?.address?.city,
                              state_or_province_code: selectedServicePoint.contactAndAddress?.address?.stateOrProvinceCode,
                              postal_code: selectedServicePoint.contactAndAddress?.address?.postalCode,
                              country_code: selectedServicePoint.contactAndAddress?.address?.countryCode,
                            },
                          };
                        }

                        v.invoice = await safeUploadInvoice()
                        if (!!v.additional?.upload) {
                          const uploadedDocs = await safeUploadAdditionalDocuments()
                          if (uploadedDocs === false) return; // Upload failed
                          v.additional.upload = uploadedDocs
                        }

                        let resp = draftOrderId
                          ? await shipmentOrderService.update(draftOrderId, v, 'user')
                          : await shipmentOrderService.create(v, 'user')

                        let toCreate = []
                        let shipperAddress = v.shipper_company_name ? `${v.shipper_company_name},${v.shipper_country_a2},${v.shipper_postcode},${v.shipper_spcode},${v.shipper_city},${v.shipper_street},${v.shipper_addr},${v.shipper_addr_2},${v.shipper_is_residential},${v.shipper_name},${v.shipper_email},${v.shipper_phone_country_code},${v.shipper_phone_no}` : null
                        let isShipperAddressExsisted = false
                        let receiverAddress = v.receiver_company_name ? `${v.receiver_company_name},${v.receiver_country_a2},${v.receiver_postcode},${v.receiver_spcode},${v.receiver_city},${v.receiver_street},${v.receiver_addr},${v.receiver_addr_2},${v.receiver_is_residential},${v.receiver_name},${v.receiver_email},${v.receiver_phone_country_code},${v.receiver_phone_no}` : null
                        let isReceiverAddressExsisted = false

                        for (let i in userAddressList) {
                          let address = userAddressList[i]
                          let flattenAddress = `${address.company},${address.country_a2},${address.postcode},${address.spcode},${address.city},${address.street},${address.line_1},${address.line_2},${address.is_residential},${address.name},${address.email},${address.phone_country},${address.phone}`
                          if (address.meta?.type == 'shipper') {
                            isShipperAddressExsisted = isShipperAddressExsisted || (shipperAddress == flattenAddress)
                          }
                          if (address.meta?.type == 'receiver') {
                            isReceiverAddressExsisted = isReceiverAddressExsisted || (receiverAddress == flattenAddress)
                          }

                          if (isShipperAddressExsisted && isReceiverAddressExsisted) break;
                        }

                        if (!isShipperAddressExsisted && !!shipperAddress) toCreate.push({
                          country_a2: v.shipper_country_a2,
                          postcode: v.shipper_postcode,
                          spcode: v.shipper_spcode,
                          city: v.shipper_city,
                          street: v.shipper_street,
                          line_1: v.shipper_addr,
                          line_2: v.shipper_addr_2,
                          is_residential: v.shipper_is_residential,
                          company: v.shipper_company_name,
                          name: v.shipper_name,
                          email: v.shipper_email,
                          phone_country: v.shipper_phone_country_code,
                          phone: v.shipper_phone_no,
                          tag: v.shipme_acct_no,
                          meta: { type: 'shipper' },
                        })

                        if (!isReceiverAddressExsisted && !!receiverAddress) toCreate.push({
                          country_a2: v.receiver_country_a2,
                          postcode: v.receiver_postcode,
                          spcode: v.receiver_spcode,
                          city: v.receiver_city,
                          street: v.receiver_street,
                          line_1: v.receiver_addr,
                          line_2: v.receiver_addr_2,
                          is_residential: v.receiver_is_residential,
                          company: v.receiver_company_name,
                          name: v.receiver_name,
                          email: v.receiver_email,
                          phone_country: v.receiver_phone_country_code,
                          phone: v.receiver_phone_no,
                          tag: v.shipme_acct_no,
                          meta: { type: 'receiver' },
                        })

                        addressService.batchCreate({
                          userId: user.id,
                          addressList: toCreate,
                          userType: 'user',
                        })

                        onSubmit(resp)
                      }
                    } finally {
                      setIsCreatingOrder(false)
                      setOpen(false)
                    }

                  }}
                  okButtonProps={{ loading: confirmLoading }}
                  onCancel={() => { setOpen(false); }}
                >
                  <Button
                    type="primary"
                    block
                    disabled={isCreatingOrder}
                    onClick={() => { setOpen(true); }}
                    className='mb-3'
                  >
                    Place Order
                  </Button>
                </Popconfirm>
                {
                  !!user?.config?.is_admin_user ? <>
                    <Button
                      type="primary"
                      block
                      disabled={isLoading}
                      onClick={() => {
                        let v = { ...form.getFieldsValue() };
                        rateService.quote({
                          vendor: vendor,
                          from: {
                            country_a2: v.shipper_country_a2,
                            postal_code: v.shipper_postcode,
                            sp_code: v.shipper_spcode,
                            city: v.shipper_city,
                            is_residential: v.shipper_is_residential,
                          },
                          to: {
                            country_a2: v.receiver_country_a2,
                            postal_code: v.receiver_postcode,
                            sp_code: v.receiver_spcode,
                            city: v.receiver_city,
                            is_residential: v.receiver_is_residential,
                          },
                          package_list: v.packages,
                          service: v.vendor_service.split(';')[1],
                          signature_type: v.signature_type,
                          declared_val: v.declared_val_amt,
                          tax_and_duty: { pay_by: v.tax_and_duty?.pay_by },
                          is_direct_delivery_only: v.is_direct_delivery_only,
                        }, 'admin').then((credentialRating) => {
                          credentialRating?.sort((a, b) => {
                            let aAmt = a?.rate?.total?.negotiatedAmount
                            if (aAmt < 0) aAmt = a?.rate?.total?.amount

                            let bAmt = b?.rate?.total?.negotiatedAmount
                            if (bAmt < 0) bAmt = b?.rate?.total?.amount

                            if (parseFloat(aAmt) < parseFloat(bAmt)) return -1
                            if (parseFloat(aAmt) > parseFloat(bAmt)) return 1
                            return 0
                          })
                          setCredentialRatingList(credentialRating || []);
                          setIsLoading(false);
                        })
                      }}
                      className='mb-3'
                    >
                      Place Order (Specific Credential)
                    </Button>
                    {
                      !!credentialRatingList && credentialRatingList.length > 0 ? <BaseTable
                        columns={[
                          { title: 'Account', key: 'account', dataIndex: 'account', className: 'table-column-125' },
                          { title: 'Name', key: 'name', dataIndex: 'name', className: 'table-column-125' },
                          { title: 'Negotiated', key: 'negotiated', dataIndex: 'negotiated', className: 'table-column-125' },
                          { title: 'Total', key: 'total', dataIndex: 'total', className: 'table-column-125' },
                          {
                            title: 'Action', key: 'action', render: (text, record) => <PlaceOrderButton user={user} credentialId={record.id} draftOrderId={draftOrderId} userAddressList={userAddressList} form={form} validateForm={validateForm} preparePickup={preparePickup} quotation={quotation} safeUploadInvoice={safeUploadInvoice} safeUploadAdditionalDocuments={safeUploadAdditionalDocuments} onSubmit={onSubmit} isServicePointEnabled={isServicePointEnabled} selectedServicePoint={selectedServicePoint} />,
                          },
                        ]}
                        data={credentialRatingList.map((credentialRating) => {
                          return {
                            id: credentialRating?.credential?.id,
                            account: credentialRating?.credential?.account_no,
                            name: credentialRating?.credential?.display_name,
                            negotiated: `${credentialRating?.rate?.total?.negotiatedAmount} ${credentialRating?.rate?.total?.negotiatedCurrency}`,
                            total: `${credentialRating?.rate?.total?.amount} ${credentialRating?.rate?.total?.currency}`,
                          }
                        })}
                      /> : null
                    }
                  </> : null
                }
              </> : null
            }

          </Col>
        </Row >
      </Form >
    </>
  );
}

function PlaceOrderButton({ user, credentialId, draftOrderId, userAddressList, form, validateForm, preparePickup, quotation, safeUploadInvoice, safeUploadAdditionalDocuments, onSubmit, isServicePointEnabled, selectedServicePoint }) {
  const [open, setOpen] = useState(false)
  const [isLoading, setIsloading] = useState(false)

  return <>
    <Popconfirm
      title="Confirm:"
      description="If you accept the quotation provided, you may proceed with placing the order."
      open={open}
      placement="bottom"
      onConfirm={async () => {
        setIsloading(true);

        try {
          const isValid = await validateForm()
          if (isValid) {
            let v = { ...form.getFieldsValue(), pickup: preparePickup() };
            if (!!v.invoice?.file) delete v.invoice.file;
            v.quotationPriceAmt = quotation?.priceAmt

            // Add service point data if enabled
            if (isServicePointEnabled && selectedServicePoint) {
              v.service_point = {
                location_id: selectedServicePoint.locationId,
                location_type: selectedServicePoint.locationType,
                company_name: selectedServicePoint.contactAndAddress?.contact?.companyName,
                display_name: selectedServicePoint.contactAndAddress?.addressAncillaryDetail?.displayName,
                address: {
                  street_lines: selectedServicePoint.contactAndAddress?.address?.streetLines,
                  city: selectedServicePoint.contactAndAddress?.address?.city,
                  state_or_province_code: selectedServicePoint.contactAndAddress?.address?.stateOrProvinceCode,
                  postal_code: selectedServicePoint.contactAndAddress?.address?.postalCode,
                  country_code: selectedServicePoint.contactAndAddress?.address?.countryCode,
                },
              };
            }

            v.invoice = await safeUploadInvoice()
            const uploadedDocs = await safeUploadAdditionalDocuments()
            if (uploadedDocs === false) return; // Upload failed
            v.additional.upload = uploadedDocs
            v.additional["credential_id"] = credentialId
            let resp = draftOrderId
              ? await shipmentOrderService.update(draftOrderId, v, 'user')
              : await shipmentOrderService.create(v, 'user')

            let toCreate = []
            let shipperAddress = v.shipper_company_name ? `${v.shipper_country_a2},${v.shipper_postcode},${v.shipper_spcode},${v.shipper_city},${v.shipper_street},${v.shipper_addr},${v.shipper_addr_2},${v.shipper_is_residential},${v.shipper_name},${v.shipper_email},${v.shipper_phone_country_code},${v.shipper_phone_no}` : null
            let isShipperAddressExsisted = false
            let receiverAddress = v.receiver_company_name ? `${v.receiver_country_a2},${v.receiver_postcode},${v.receiver_spcode},${v.receiver_city},${v.receiver_street},${v.receiver_addr},${v.receiver_addr_2},${v.receiver_is_residential},${v.receiver_name},${v.receiver_email},${v.receiver_phone_country_code},${v.receiver_phone_no}` : null
            let isReceiverAddressExsisted = false

            for (let i in userAddressList) {
              let address = userAddressList[i]
              let flattenAddress = `${address.country_a2},${address.postcode},${address.spcode},${address.city},${address.street},${address.line_1},${address.line_2},${address.is_residential},${address.name},${address.email},${address.phone_country},${address.phone}`
              if (address.meta?.type == 'shipper') {
                isShipperAddressExsisted = isShipperAddressExsisted || (shipperAddress == flattenAddress)
              }
              if (address.meta?.type == 'receiver') {
                isReceiverAddressExsisted = isReceiverAddressExsisted || (receiverAddress == flattenAddress)
              }

              if (isShipperAddressExsisted && isReceiverAddressExsisted) break;
            }

            if (!isShipperAddressExsisted && !!shipperAddress) toCreate.push({
              country_a2: v.shipper_country_a2,
              postcode: v.shipper_postcode,
              spcode: v.shipper_spcode,
              city: v.shipper_city,
              street: v.shipper_street,
              line_1: v.shipper_addr,
              line_2: v.shipper_addr_2,
              is_residential: v.shipper_is_residential,
              company: v.shipper_company_name,
              name: v.shipper_name,
              email: v.shipper_email,
              phone_country: v.shipper_phone_country_code,
              phone: v.shipper_phone_no,
              tag: v.shipme_acct_no,
              meta: { type: 'shipper' },
            })

            if (!isReceiverAddressExsisted && !!receiverAddress) toCreate.push({
              country_a2: v.receiver_country_a2,
              postcode: v.receiver_postcode,
              spcode: v.receiver_spcode,
              city: v.receiver_city,
              street: v.receiver_street,
              line_1: v.receiver_addr,
              line_2: v.receiver_addr_2,
              is_residential: v.receiver_is_residential,
              company: v.receiver_company_name,
              name: v.receiver_name,
              email: v.receiver_email,
              phone_country: v.receiver_phone_country_code,
              phone: v.receiver_phone_no,
              tag: v.shipme_acct_no,
              meta: { type: 'receiver' },
            })

            addressService.batchCreate({
              userId: user.id,
              addressList: toCreate,
              userType: 'user',
            })

            onSubmit(resp)
          }
        } finally {
          setIsloading(false)
          setOpen(false)
        }
      }}
      onCancel={() => { setOpen(false); }}
    >
      <Button
        type="primary"
        block
        disabled={isLoading}
        onClick={() => { setOpen(true) }}
      >
        Place Order
      </Button>
    </Popconfirm>
  </>
}
