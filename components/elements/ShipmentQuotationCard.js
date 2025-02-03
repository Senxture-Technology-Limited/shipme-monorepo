import { Button, Col, Popover, Row } from 'antd';
import { useState } from "react";
import { VENDOR_MAP } from "../constants/vendor";
import BigNumber from 'bignumber.js';
import quotationStore from '../store/quotation-store';
import { v4 as uuid } from 'uuid';
import { useRouter } from 'next/router';
import { rateService } from '../../services/rate.service';
import CredentialRating from './CredentialRating';

export default function ShipmentQuotationCard({ user, quotation, form, i, tintWarning }) {
  const router = useRouter();

  const vendorMap = VENDOR_MAP[quotation.service.vendor];

  const [rateCard, setRateCard] = useState(null);

  let msg = ""
  if (!!quotation.error) {
    try {
      const err = Array.isArray(quotation.error?.message?.errors) ? quotation.error.message.errors[0].message : quotation.error.message
      const code = (err.match(/\[(\d+)\]/) || [err])[1];
      msg = code.startsWith("04") ? `Unsupported (Please contact Shipme if necessary) [${code}]` : err
    } catch (e) {
      console.log(e)
    }

    return <div className='row' key={`quotation-${i}`}>
      <div className='col-xxl-12'>
        <div className="card">
          <div className="card-body">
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
                  {vendorMap.name} - {vendorMap.service_map[quotation.service.service].name}
                </h5>
                <div className="d-flex justify-content-between mt-3">
                  <div className="text-start">{msg}</div>
                  <div className="text-end"></div>
                </div>
              </Col>
            </Row>
          </div>
        </div>
      </div>
    </div>
  }

  const tndType = form.getFieldValue(["tax_and_duty", "type"])

  return <>
    <div className='row' key={`quotation-${i}`}>
      <div className='col-xxl-12'>

        <div className="card">
          <div className="card-body">
            <Popover content={renderOption({ user, router, form, quotation, setRateCard })} title="Quotation Options" trigger="click">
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
                        {vendorMap.name} - {vendorMap.service_map[quotation.service.service].name}
                      </h5>
                    </Col>
                    <Col xs={24} md={12}>
                      {
                        !!tintWarning[`${quotation.service.vendor};${quotation.service.service}`] ?
                          <h5 className="card-title">
                            <div className="text-end">
                              <p className="mb-0"><span className="text-dark">Estimated Delivery Date:</span></p>
                              <p className="mb-0"><span className="mb-0" >Peak Season Unable To Estimate</span></p>
                            </div>
                          </h5> :
                          !!quotation.tint ? <h5 className="card-title">
                            <div className="text-end">
                              <p className="mb-0"><span className="text-dark">Estimated Delivery Date:</span></p>
                              <p className="mb-0">
                                <span className="text-dark">{quotation.tint.date} ({quotation.tint.daysFrom == quotation.tint.daysTo ? quotation.tint.daysFrom : `${quotation.tint.daysFrom}-${quotation.tint.daysTo}`} days)</span>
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
                          <span className="text-dark">{quotation.unit.currency} {new BigNumber(quotation.breakdown.base).plus(quotation.breakdown.pss).toNumber()}</span> - FREIGHT
                        </p>
                        <p className="mb-0">
                          <span className="text-dark">{quotation.unit.currency} {quotation.breakdown.fuel}</span> - FUEL SURCHARGE
                        </p>
                        {
                          quotation.service.vendor == "fedex" && tndType == "shipper" ?
                            <p className="mb-0">
                              <span className="text-dark">Depends on FedEx</span> - DUTY & TAX SURCHARGES
                            </p> : <></>
                        }
                        {
                          quotation.breakdown.service_list.map(service => {
                            return renderQuotationItem({ vendor: quotation.service.vendor, service })
                          })
                        }
                      </div>
                    </div>
                    <div className="text-end">
                      <p className="mb-0">
                        <strong style={{ fontSize: 'large' }}>{quotation.unit.currency} {quotation.price}</strong>
                      </p>
                      <p className="mb-0">
                        <span className="circle bg-success" /> Billable: {quotation.weight.billable} KG
                      </p>
                      <p className="mb-0">
                        <span className="circle bg-success" /> {quotation.additional.from_country_a2} -{">"} {quotation.additional.to_country_a2}
                      </p>
                      <p className="mb-0">
                        <span className="circle bg-success" /> Zone {quotation.additional.zone} ({quotation.additional.delivery_type})
                      </p>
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
          </div>
        </div>
      </div>
    </div>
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
  setOptionLoading(true)

  try {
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
      signature_type: fields.additional.signature_type,
      declared_val: fields.additional.declared_val,
      tax_and_duty: { pay_by: fields.tax_and_duty.type },
      is_direct_delivery_only: fields.additional.is_direct_delivery_only,
    }, 'user')

    const credentialRating = credentialRatingList.sort((a, b) => {
      let aAmt = a?.rate?.total?.negotiatedAmount
      if (aAmt < 0) aAmt = a?.rate?.total?.amount

      let bAmt = b?.rate?.total?.negotiatedAmount
      if (bAmt < 0) bAmt = b?.rate?.total?.amount

      if (parseFloat(aAmt) < parseFloat(bAmt)) return -1
      if (parseFloat(aAmt) > parseFloat(bAmt)) return 1
      return 0
    })[0]

    setRateCard({
      credentialRating: credentialRating,
      quotation: quotation,
    })
  } finally {
    setOptionLoading(false);
  }
}

/* Render -> */

function renderOption({ user, router, form, quotation, setRateCard }) {
  const [optionLoading, setOptionLoading] = useState(false);

  const isServiceAllowed = !!form.getFieldValue(["from", "postal_code"]) && !!form.getFieldValue(["to", "postal_code"])

  return <>
    <Button
      color="primary"
      type="primary"
      onClick={() => { optionProcessToOrder({ router, form, quotation, setOptionLoading }) }}
      loading={optionLoading}
    >
      Process To Order
    </Button><br />
    {
      user?.config?.is_admin_user && isServiceAllowed ? <Button
        color="primary"
        type="primary"
        onClick={() => { optionGetBestRate({ form, quotation, setOptionLoading, setRateCard }) }}
        loading={optionLoading}
        style={{ marginTop: '5px' }}
      >
        Show Best Rating
      </Button> : null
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
