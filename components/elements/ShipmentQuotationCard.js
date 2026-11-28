import { Button, Col, InputNumber, Popover, Row } from 'antd';
import { useState } from "react";
import { VENDOR_MAP } from "../constants/vendor";
import BigNumber from 'bignumber.js';
import quotationStore from '../store/quotation-store';
import { v4 as uuid } from 'uuid';
import { useRouter } from 'next/router';
import { rateService } from '../../services/rate.service';
import CredentialRating from './CredentialRating';
import getConfig from "next/config";
import { isTestnetEnv } from '../../utils/runtime';

export default function ShipmentQuotationCard({ user, quotation, setQuotation, form, i, tintWarning, history, setHistory, saveServiceQuotation }) {
  const router = useRouter();
  const { publicRuntimeConfig } = getConfig();
  const { env } = publicRuntimeConfig;
  const supportName = isTestnetEnv(env) ? "support" : "Shipme";

  const vendorMap = VENDOR_MAP[quotation.service.vendor];

  const [displayQuotation, setDisplayQuotation] = useState({ ...quotation })
  const [rateCard, setRateCard] = useState(null);
  const [isQuotationAllowToUpdate, setIsQuotationAllowToUpdate] = useState(false)

  const result = history?.result || null
  const isResultSameVendorService = !!result && result?.service?.vendor == quotation.service.vendor && result?.service?.service == quotation.service.service
  const compareQuotation = isResultSameVendorService ? result : null

  let msg = ""
  if (!!quotation.error) {
    try {
      const err = Array.isArray(quotation.error?.message?.errors) ? quotation.error.message.errors[0].message : quotation.error.message
      const code = (err.match(/\[(\d+)\]/) || [err])[1];
      msg = code.startsWith("04") ? `Unsupported (Please contact ${supportName} if necessary) [${code}]` : err
    } catch (e) {
      console.log(e)
    }

    return <>
      <Row align="middle">
        <Col xs={4}>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <img src={vendorMap.logo} className="" style={{
              height: '100%',
              width: '100%',
              maxWidth: '90px',
              maxHeight: '90px',
              objectFit: 'contain',
              paddingRight: '10px',
            }} />
          </div>
        </Col>
        <Col xs={20}>
          <h5 className="card-title">
            {vendorMap.name} - {vendorMap.service_map[displayQuotation.service.service].name}
          </h5>
          <div className="d-flex justify-content-between mt-3">
            <div className="text-start">{msg}</div>
            <div className="text-end"></div>
          </div>
        </Col>
      </Row>
    </>
  }

  const tndType = form.getFieldValue(["tax_and_duty", "type"])
  const isTotalRateCard = displayQuotation.additional?.collection_type === "total"

  return <>
    <Popover
      content={renderOption({ user, router, form, quotation, setQuotation, setIsQuotationAllowToUpdate, rateCard, setRateCard, saveServiceQuotation })}
      title="Quotation Options"
      trigger="click"
      open={isQuotationAllowToUpdate ? false : null}
    >
      <Row align="middle" style={{ cursor: "pointer" }}>
        <Col xs={4}>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
            <img src={vendorMap.logo} className="" style={{
              height: '100%',
              width: '100%',
              maxWidth: '90px',
              maxHeight: '90px',
              objectFit: 'contain',
              paddingRight: '10px',
            }} />
          </div>
        </Col>
        <Col xs={20}>
          <Row>
            <Col xs={24} md={12}>
              <h5 className="card-title">
                {vendorMap.name} - {vendorMap.service_map[displayQuotation.service.service].name}
              </h5>
            </Col>
            <Col xs={24} md={12}>
              {
                !!tintWarning[`${displayQuotation.service.vendor};${displayQuotation.service.service}`] ?
                  <h5 className="card-title">
                    <div className="text-end">
                      <p className="mb-0"><span className="text-dark">Estimated Delivery Date:</span></p>
                      <p className="mb-0"><span className="mb-0" >Peak Season Unable To Estimate</span></p>
                    </div>
                  </h5> :
                  !!displayQuotation.tint ? <h5 className="card-title">
                    <div className="text-end">
                      <p className="mb-0"><span className="text-dark">Estimated Delivery Date:</span></p>
                      <p className="mb-0">
                        <span className="text-dark">{displayQuotation.tint.date} ({displayQuotation.tint.daysFrom == displayQuotation.tint.daysTo ? displayQuotation.tint.daysFrom : `${displayQuotation.tint.daysFrom}-${displayQuotation.tint.daysTo}`} days)</span>
                      </p>
                    </div>
                  </h5> : <></>
              }
            </Col>
          </Row>

          <div className="d-flex justify-content-between mt-3">
            <div className="text-start">
              <div className="flex-grow-1">
                <p className="mb-0">
                  <span className="text-dark">{displayQuotation.unit.currency} {new BigNumber(displayQuotation.breakdown.base).plus(displayQuotation.breakdown.pss).toNumber()}</span> - FREIGHT
                </p>
                <p className="mb-0">
                  <span className="text-dark">{displayQuotation.unit.currency} {displayQuotation.breakdown.fuel}</span> - FUEL SURCHARGE
                </p>
                {
                  displayQuotation.service.vendor == "fedex" && tndType == "shipper" ?
                    <p className="mb-0">
                      <span className="text-dark">Depends on FedEx</span> - DUTY & TAX SURCHARGES
                    </p> : <></>
                }
                {
                  displayQuotation.breakdown.service_list.map(service => {
                    return renderQuotationItem({ vendor: displayQuotation.service.vendor, service })
                  })
                }
              </div>
            </div>
            <div className="text-end">
              <p className="mb-0">
                <strong style={{ fontSize: 'large', display: 'flex', justifyContent: 'flex-end' }}>
                  {displayQuotation.unit.currency} {isQuotationAllowToUpdate ? <>
                    <InputNumber
                      style={{ marginLeft: '5px' }}
                      onBlur={(e) => {
                        let q = { ...displayQuotation }
                        const price = new BigNumber(e.target.value)
                        if (isTotalRateCard) {
                          const services = (q.breakdown.service_list || []).reduce(
                            (total, service) => total.plus(new BigNumber(service?.price || 0)),
                            new BigNumber(0),
                          )
                          q.price = price.toNumber()
                          q.breakdown = {
                            ...q.breakdown,
                            base: price.minus(services).minus(q.breakdown.fuel).toNumber(),
                            pss: 0,
                          }
                          setDisplayQuotation(q)
                          setQuotation(q)
                          return
                        }

                        let { base, pss, fuel } = q.breakdown

                        // calculate frieght, fuel surcharge etc. revertly
                        fuel = new BigNumber(fuel)
                        base = new BigNumber(base)
                        pss = new BigNumber(pss)

                        const freight = base.plus(pss)
                        const services = new BigNumber(q.price).minus(freight).minus(fuel)
                        const fuelChargePercentage = fuel.dividedBy(freight.plus(services))
                        const basePssPercentage = base.dividedBy(pss)

                        const newFreightServices = price.dividedBy(fuelChargePercentage.plus(new BigNumber(1))).decimalPlaces(2, BigNumber.ROUND_UP)
                        const newFuel = newFreightServices.times(fuelChargePercentage).decimalPlaces(2, BigNumber.ROUND_UP)
                        const newFreight = price.minus(newFuel).minus(services)
                        const newPss = newFreight.dividedBy(basePssPercentage).dividedBy(2).decimalPlaces(2, BigNumber.ROUND_UP)
                        const newBase = newFreight.minus(newPss)

                        q.price = price.toNumber()
                        q.breakdown.base = newBase.toNumber()
                        q.breakdown.pss = newPss.toNumber()
                        q.breakdown.fuel = newFuel.toNumber()

                        setDisplayQuotation(q)
                      }}
                      defaultValue={displayQuotation.price}
                    />
                  </> : displayQuotation.price}
                </strong>
              </p>
              <p className="mb-0">
                <span className="circle bg-success" /> Billable: {displayQuotation.weight.billable} KG
              </p>
              <p className="mb-0">
                <span className="circle bg-success" /> {displayQuotation.additional.from_country_a2} -{">"} {displayQuotation.additional.to_country_a2}
              </p>
              <p className="mb-0">
                <span className="circle bg-success" /> Zone {displayQuotation.additional.zone} ({displayQuotation.additional.delivery_type})
              </p>
              {isQuotationAllowToUpdate ? <><Button
                type='primary'
                style={{ marginTop: "5px", marginRight: "0px" }}
                onClick={() => {
                  setQuotation(displayQuotation)
                  setIsQuotationAllowToUpdate(false)
                }}
              >
                Confirm
              </Button>
              </> : null}
            </div>
          </div>
        </Col>
      </Row>
    </Popover>
    {
      !!rateCard ? <>
        <hr />
        <Row align="middle">
          <Col xs={24}>
            <CredentialRating
              credentialRating={rateCard.credentialRating}
              price={rateCard.quotation?.price}
              setClose={() => { setRateCard(null) }}
            />
          </Col>
        </Row>
      </> : null
    }
    {
      !!compareQuotation ? <>
        <hr />
        <Row align="middle">
          <Col xs={24}>
            <h5 className="d-flex justify-content-between card-title">
              <div className="text-start">
                Comparison: {history.create_time}
              </div>
              <div className="text-end">
                <a onClick={() => { setHistory(null) }}>X</a>
              </div>
            </h5>
            <br />
            <ShipmentQuotationCard
              user={user}
              quotation={compareQuotation}
              setQuotation={setQuotation}
              form={form}
              i={i}
              tintWarning={tintWarning}
            />
          </Col>
        </Row>
        <Row align="middle">
          <Col xs={24}>
            <CredentialRating
              credentialRating={history.credential_rating}
              price={history.result?.price}
            />
          </Col>
        </Row>
      </> : null
    }
  </>
}

const ShipmentQuotationItemMap = {
  ups: {
    '541': "DIRECT DELIVERY ONLY",
    '121': "SIGNATURE REQUIRED",
    '378': "DUTY & TAX SURCHARGE",
    '270': "RESIDENTIAL DELIVERY",
  },
  dhl: {
    'SA': "SIGNATURE REQUIRED",
    'SD': "SIGNATURE REQUIRED",
    'DD': "DUTY & TAX SURCHARGE",
    'TK': "RESIDENTIAL DELIVERY",
  },
  fedex: {
    'SIGNATURE_OPTION': "SIGNATURE REQUIRED",
    'RESIDENTIAL_DELIVERY': "RESIDENTIAL DELIVERY",
  },
}

const optionProcessToOrder = ({ router, form, quotation, setOptionLoading }) => {
  setOptionLoading(true);

  try {
    const key = uuid();
    quotationStore.set({ form: form.getFieldsValue(), quotation: quotation, key: key });
    router.push(`/dashboard/order/create?quotation_key=${key}`);
  } finally {
    setOptionLoading(false);
  }
};

const optionGetBestRate = async ({ form, quotation, setOptionLoading, setRateCard }) => {
  try {
    setOptionLoading(true)
    const credentialRating = await getBestRate({ form, quotation })
    setRateCard({ credentialRating: credentialRating, quotation: quotation })
  } finally {
    setOptionLoading(false);
  }
}

const optionSaveQuotation = async ({ form, quotation, rateCard, setOptionLoading, saveServiceQuotation }) => {
  try {
    setOptionLoading(true)
    const credentialRating = !!rateCard ? rateCard.credentialRating : await getBestRate({ form, quotation })
    await saveServiceQuotation(quotation, credentialRating)
  } finally {
    setOptionLoading(false);
  }
}

/* Render -> */

function renderOption({ user, router, form, quotation, setQuotation, setIsQuotationAllowToUpdate, rateCard, setRateCard, saveServiceQuotation }) {
  const [optionLoading, setOptionLoading] = useState(false);

  const isServiceAllowed = !!form.getFieldValue(["from", "postal_code"]) && !!form.getFieldValue(["to", "postal_code"])

  let optionList = [
    { children: "Process To Order", onClick: () => { optionProcessToOrder({ router, form, quotation, setOptionLoading }) } },
  ]

  if (user?.config?.is_admin_user && isServiceAllowed) {
    optionList.push(
      { children: "Show Best Rating", onClick: () => { optionGetBestRate({ form, quotation, setOptionLoading, setRateCard }) } },
      { children: "Edit Quotation", onClick: () => { setIsQuotationAllowToUpdate(true) } },
      { children: "Save Quotation", onClick: async () => { optionSaveQuotation({ form, quotation, rateCard, setOptionLoading, saveServiceQuotation }) } },
    )
  }


  return <>
    {
      optionList.map((option, i) => <>

        <Button
          color="primary"
          type="primary"
          loading={optionLoading}
          style={i >= 1 ? { marginTop: '5px' } : {}}
          {...option}
        />
        <br />
      </>
      )
    }
  </>
}

function renderQuotationItem({ vendor, service }) {
  const vendorMap = ShipmentQuotationItemMap[vendor] || {}
  const name = vendorMap[service.code] || service.name.toUpperCase()

  // TODO: OMG consider unique key warning
  return <p className="mb-0">
    <span className="text-dark">{service.currency} {service.price}</span> - {name}
  </p>
}

/* <- Render */

/* Internal -> */

async function getBestRate({ form, quotation }) {
  const fields = form.getFieldsValue()

  const credentialRatingList = await rateService.quote({
    vendor: quotation.service.vendor,
    service: quotation.service.service,
    from: {
      country_a2: fields.from.country_a2,
      postal_code: fields.from.postal_code,
      sp_code: fields.from.sp_code,
      city: fields.from.city,
      is_residential: fields.from.is_residential,
    },
    to: {
      country_a2: fields.to.country_a2,
      postal_code: fields.to.postal_code,
      sp_code: fields.to.sp_code,
      city: fields.to.city,
      is_residential: fields.to.is_residential,
    },
    package_list: fields.package_list,
    package_type: quotation.service.vendor === "fedex" ? (fields.additional?.package_type || "YOUR_PACKAGING") : undefined,
    signature_type: fields.additional.signature_type,
    declared_val: fields.additional.declared_val,
    tax_and_duty: { pay_by: fields.tax_and_duty.type },
    is_direct_delivery_only: fields.additional.is_direct_delivery_only,
  }, 'user')

  return credentialRatingList.sort((a, b) => {
    let aAmt = a?.rate?.total?.negotiatedAmount
    if (aAmt < 0) aAmt = a?.rate?.total?.amount

    let bAmt = b?.rate?.total?.negotiatedAmount
    if (bAmt < 0) bAmt = b?.rate?.total?.amount

    aAmt = Math.round(parseFloat(aAmt) * 100)
    bAmt = Math.round(parseFloat(bAmt) * 100)

    if (aAmt < bAmt) return -1
    if (aAmt > bAmt) return 1
    return credentialPriority(a?.credential) - credentialPriority(b?.credential)
  })[0]
}

// 1 is the highest priority; credentials without a priority rank last.
function credentialPriority(credential) {
  const priority = credential?.priority
  return Number.isInteger(priority) && priority > 0 ? priority : Number.MAX_SAFE_INTEGER
}

/* <- Internal */