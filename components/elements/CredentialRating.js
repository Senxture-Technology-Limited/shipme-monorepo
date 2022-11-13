
function CredentialRating({ vendor, username, displayName, ratingAmount, ratingCurrency }) {
    let now = new Date();

    let nowHours = ("0" + now.getHours()).slice(-2);
    let nowMinutes = ("0" + now.getMinutes()).slice(-2);
    let nowSeconds = ("0" + now.getSeconds()).slice(-2);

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
                                <div className="flex-grow-1">
                                    <h6 className="mb-0">
                                        {vendor} ({username}) <span className="circle bg-success"></span>
                                    </h6>
                                </div>
                                <div className="flex-grow-1">
                                    <h6 className="mb-0">
                                        {`${nowHours}:${nowMinutes}:${nowSeconds}`} <span className="circle bg-success"></span>
                                    </h6>
                                </div>
                            </div>
                            <div className="text-end">
                                <p className="mb-2">
                                    <strong className="text-primary">{ratingAmount} {ratingCurrency}</strong>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
export default CredentialRating;
