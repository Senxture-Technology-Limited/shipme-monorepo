import CredentialRating from "../../components/elements/CredentialRating";
import LayoutAdmin from "../../components/layout/LayoutAdmin";
import ShipmentRatingForm from "../../components/form/ShipmentRatingForm";
const BigNumber = require('bignumber.js');

import { useEffect, useState } from "react";
import { rateService } from "../../services/rate.service";
import moment from "moment-timezone";
import { message } from "antd";

const VENDOR_LABELS = {
  ups: 'UPS',
  dhl: 'DHL',
  fedex: 'FedEx',
};

function getWeeklyFuel(list) {
  const thisMonday = parseInt(moment().startOf('isoWeek').format('YYYYMMDD'));
  const nextMonday = parseInt(moment().startOf('isoWeek').add(1, 'week').format('YYYYMMDD'));
  return {
    last_week: list.find(e => e.date < thisMonday) || null,
    this_week: list.find(e => e.date < nextMonday) || null,
    next_week: list.find(e => e.date >= nextMonday) || null,
  };
}

function formatFuelCell(entry) {
  if (!entry) return null;
  return {
    date: moment(entry.date?.toString(), 'YYYYMMDD').format('YYYY/MM/DD'),
    pct: new BigNumber(entry.percentage).times(100).toFixed(2) + '%',
  };
}

function Rating() {
  const [credentialRatingList, setCredentialRatingList] = useState([])
  const [vendorFuelData, setVendorFuelData] = useState(null);
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    rateService.getVendorFuelSurcharges().then(resp => {
      setVendorFuelData(resp);
    })
  }, [])

  return (
    <>
      <LayoutAdmin
        // pageTitle="Dashboard"
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          <div className="col-xxl-7 col-xl-7 col-lg-7">
            <div className="card">
              <div className="card-body">
                <ShipmentRatingForm
                  isLoading={isLoading}
                  onSubmit={(fields) => {
                    setIsLoading(true);
                    rateService.quote({
                      vendor: fields.vendor,
                      from: {
                        country_a2: fields.fromCountryCode,
                        postal_code: fields.fromPostalCode,
                        sp_code: fields.fromStateProvinceCode,
                        city: fields.fromCity,
                        is_residential: fields.fromIsResidential,
                      },
                      to: {
                        country_a2: fields.toCountryCode,
                        postal_code: fields.toPostalCode,
                        sp_code: fields.toStateProvinceCode,
                        city: fields.toCity,
                        is_residential: fields.toIsResidential,
                      },
                      package_list: fields.packages,
                      service: fields.service,
                      package_type: fields.vendor === "fedex" ? (fields.packageType || "YOUR_PACKAGING") : undefined,
                      signature_type: fields.signatureType,
                      declared_val: fields.declaredValue,
                      tax_and_duty: { pay_by: fields.dutyAndTaxPayer },
                      is_direct_delivery_only: fields.isDirectDeliveryOnly,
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
                  onError={(msg) => {
                    setIsLoading(false);
                    message.error(msg);
                  }}
                />
              </div>
            </div>
          </div>
          <div className="col-xxl-5">
            {vendorFuelData && (
              <div className="card top-bid">
                <div className="card-body">
                  <h4 className="card-title mb-3">Fuel Surcharges</h4>
                  <div className="table-responsive">
                    <table className="table table-bordered mb-0">
                      <thead>
                        <tr>
                          <th>Vendor</th>
                          <th>Last Week</th>
                          <th>This Week</th>
                          <th>Next Week</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.keys(VENDOR_LABELS).map(vendor => {
                          const weekly = getWeeklyFuel(vendorFuelData[vendor] || []);
                          const lastWeek = formatFuelCell(weekly.last_week);
                          const thisWeek = formatFuelCell(weekly.this_week);
                          const nextWeek = formatFuelCell(weekly.next_week);
                          return (
                            <tr key={vendor}>
                              <td><strong>{VENDOR_LABELS[vendor]}</strong></td>
                              <td style={{color: '#999'}}>
                                {lastWeek ? (<>
                                  <span style={{fontSize: '0.8em'}}>{lastWeek.date}</span><br />
                                  <span>{lastWeek.pct}</span>
                                </>) : '-'}
                              </td>
                              <td style={{fontWeight: 'bold', color: '#000'}}>
                                {thisWeek ? (<>
                                  <span style={{fontSize: '0.8em'}}>{thisWeek.date}</span><br />
                                  <span>{thisWeek.pct}</span>
                                </>) : '-'}
                              </td>
                              <td style={{color: '#d4a017'}}>
                                {nextWeek ? (<>
                                  <span style={{fontSize: '0.8em'}}>{nextWeek.date}</span><br />
                                  <span>{nextWeek.pct}</span>
                                </>) : <span className="text-muted" style={{fontStyle: 'italic'}}>Not Yet Announced</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {credentialRatingList != null && credentialRatingList != undefined ? credentialRatingList.map(credentialRating => {
              if (credentialRating == null || credentialRating == undefined) {
                return null;
              }

              return (
                <>
                  <div className="card top-bid">
                    <div className="card-body">
                      <CredentialRating
                        credentialRating={credentialRating}
                      />
                    </div>
                  </div>
                </>
              )
            }) : null}
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default Rating;
