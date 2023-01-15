
function CredentialRating({ vendor, username, displayName, rate, billing }) {
    let now = new Date();

    let nowHours = ("0" + now.getHours()).slice(-2);
    let nowMinutes = ("0" + now.getMinutes()).slice(-2);
    let nowSeconds = ("0" + now.getSeconds()).slice(-2);

    let total = rate.total;
    let base = rate.base;
    let transportation = rate.transportation;
    let items = rate.items;

    let billingWeight = billing ? billing.weight + ' ' + billing.weightUnit : null;

    return (
        <>
            <div className="card top-bid">
                <div className="card-body">
                    <div className="row align-items-center">
                        <h5 className="card-title">
                            {displayName}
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
                                {
                                    transportation && transportation.amount != total.amount ? 
                                        <>
                                            <div className="flex-grow-1">
                                                <p className="mb-0">
                                                <span className="text-dark">{transportation.amount} {transportation.currency}</span> - TRANSPORTATION
                                                </p>
                                            </div>
                                        </> 
                                    : null
                                }
                                {items ? items.map(item => {
                                    return(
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
                                <div className="flex-grow-1">
                                    <h6 className="mb-0">
                                        <span className="circle bg-success"></span> {vendor} ({username})
                                    </h6>
                                </div>
                                <div className="flex-grow-1">
                                    <h6 className="mb-0">
                                        <span className="circle bg-success"></span> {`${nowHours}:${nowMinutes}:${nowSeconds}`}
                                    </h6>
                                </div>
                                {
                                  billingWeight ? 
                                  <div className="flex-grow-1">
                                      <h6 className="mb-0">
                                          <span className="circle bg-success"></span> {`Weight: ${billingWeight}`}
                                      </h6>
                                  </div> : null
                                }
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
export default CredentialRating;
