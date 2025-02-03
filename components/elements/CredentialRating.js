import moment from "moment";
import BigNumber from 'bignumber.js';
import { Button } from "antd";

function CredentialRating({ credentialRating, price, setClose }) {
  if (!credentialRating || !credentialRating.credential) return null;

  let { credential, channel, rate, billing, fuel_charge, weight } = credentialRating;
  if (fuel_charge) {
    fuel_charge.displayDate = moment(fuel_charge.date?.toString(), 'YYYYMMDD').format('YYYY/MM/DD')
    fuel_charge.displayPercentage = new BigNumber(fuel_charge.percentage).times(100).toFixed(2) + '%'
  }
  let { partner, account_no, display_name } = credential;
  if (!!channel?.displayName) display_name += ` - ${channel?.displayName}`

  let now = moment(new Date(credentialRating.now)).format("YYYY-MM-DD HH:mm:ss");

  let { total, base, transportation, items } = rate;
  let billingWeight = billing ? billing.weight + ' ' + billing.weightUnit : null;
  let actualWeight = weight?.actual
  let dimensionWeight = weight?.dimension

  return (
    <>
      <div className="row align-items-center">
        <h5 className="d-flex justify-content-between card-title">
          <div className="text-start">
            {display_name}
          </div>
          <div className="text-end">
            { !!setClose ? <a onClick={setClose}>X</a> : null }
          </div>
        </h5>
        <div className="d-flex justify-content-between mt-3 mb-3">
          <div className="text-start">
            {
              total && total.negotiatedAmount > 0 ? <>
                <div className="flex-grow-1">
                  <p className="mb-2">
                    <strong className="text-primary">{total.negotiatedAmount} {total.negotiatedCurrency ? total.negotiatedCurrency : total.currency}</strong> - TOTAL (NEGOTIATED)
                  </p>
                </div>
                <hr className="dropdown-divider my-4" />
              </>
                : null
            }

            {
              total && total.amount > 0 ? <>
                <div className="flex-grow-1">
                  <p className="mb-2">
                    <strong className="text-primary">{total.amount} {total.currency}</strong> - TOTAL (REGULAR)
                  </p>
                </div>
              </>
                : null
            }

            {
              base && base.amount > 0 ?
                <div className="flex-grow-1">
                  <p className="mb-0">
                    <span className="text-dark">{base.amount} {base.currency}</span> - BASE
                  </p>
                </div>
                : null
            }
            {items ? items.map(item => {
              return (
                <>
                  <div className="flex-grow-1">
                    <p className="mb-0">
                      <span className="text-dark">{item.amount} {item.currency}</span> - {item.item}
                    </p>
                  </div>
                </>
              )
            }) : null}
          </div>
          <div className="text-end">
            {renderRevenue({ price, total })}
            <div className="flex-grow-1">
              <h6 className="mb-0">
                <span className="circle bg-success"></span> {partner} ({account_no})
              </h6>
            </div>
            <div className="flex-grow-1">
              <h6 className="mb-0">
                <span className="circle bg-success"></span> {`${now}`}
              </h6>
            </div>
            {
              actualWeight ?
                <div className="flex-grow-1">
                  <h6 className="mb-0">
                    <span className="circle bg-success"></span> {`Actual: ${actualWeight}`}
                  </h6>
                </div> : null
            }
            {
              dimensionWeight ?
                <div className="flex-grow-1">
                  <h6 className="mb-0">
                    <span className="circle bg-success"></span> {`Dimension: ${dimensionWeight}`}
                  </h6>
                </div> : null
            }
            {
              billingWeight ?
                <div className="flex-grow-1">
                  <h6 className="mb-0">
                    <span className="circle bg-success"></span> {`Billable: ${billingWeight}`}
                  </h6>
                </div> : null
            }
            {
              fuel_charge ? <>
                <div className="flex-grow-1">
                  <h6 className="mb-0">
                    <span className="circle bg-success"></span> {`Fuel Charge (${fuel_charge.displayDate}): ${fuel_charge.displayPercentage}`}
                  </h6>
                </div>
              </> : null
            }
          </div>
        </div>
      </div>
    </>
  );
}
export default CredentialRating;

function renderRevenue({ price, total }) {
  if (!price) return null;

  const revenue = new BigNumber(price).minus(new BigNumber(total.negotiatedAmountInHkd || total.negotiatedAmount)).toNumber()

  return <>
    <div className="flex-grow-1">
      <h6 className="mb-0">
        {revenue > 0 ? <span className="circle bg-success" /> : <span className="circle bg-danger" />} Revenue: {revenue} HKD
      </h6>
    </div>
  </>
}