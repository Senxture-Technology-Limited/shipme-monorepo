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

function getFuelEntryStyle(entry, list) {
  if (!entry) return {};
  const todayInt = parseInt(moment().format('YYYYMMDD'));
  const isFuture = entry.date > todayInt;
  const isCurrent = !isFuture && entry === list.find(e => e.date <= todayInt);
  if (isCurrent) return { fontWeight: 'bold', color: '#000' };
  if (isFuture) return { color: '#d4a017' };
  return { color: '#999' };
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
                        </tr>
                      </thead>
                      <tbody>
                        {Object.keys(VENDOR_LABELS).map(vendor => {
                          const list = vendorFuelData[vendor] || [];
                          return (
                            <tr key={vendor}>
                              <td><strong>{VENDOR_LABELS[vendor]}</strong></td>
                              {[0, 1, 2].map(i => {
                                const entry = list[i];
                                const style = getFuelEntryStyle(entry, list);
                                return (
                                  <td key={i} style={style}>
                                    {entry ? (
                                      <>
                                        <span style={{fontSize: '0.8em'}}>
                                          {moment(entry.date?.toString(), 'YYYYMMDD').format('YYYY/MM/DD')}
                                        </span>
                                        <br />
                                        <span>
                                          {new BigNumber(entry.percentage).times(100).toFixed(2)}%
                                        </span>
                                      </>
                                    ) : '-'}
                                  </td>
                                );
                              })}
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
