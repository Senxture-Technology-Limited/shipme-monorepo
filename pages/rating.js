import CredentialRating from "../components/elements/CredentialRating";
import LayoutAdmin from "../components/layout/LayoutAdmin";
import ShipmentRatingForm from "../components/form/ShipmentRatingForm";

import { useState } from "react";
import { rateService } from "../services/rate.service";

function Rating() {
    const [credentialRatingList, setCredentialRatingList] = useState([])

    return (
        <>
            <LayoutAdmin
                headTitle="Shipme HK"
                // pageTitle="Dashboard"
                pageTitleSub={"Admin Panel"}
                pageClass={"admin"}
                parent={"Home"}
                child={"Dashboard"}
            >
                <div className="row">
                    <div className="col-xxl-8 col-xl-8 col-lg-8">
                        <div className="card">
                            <div className="card-body">
                                <ShipmentRatingForm
                                    onSubmit={(fields) => {
                                        rateService.quote(fields).then((credentialRating) => {
                                            setCredentialRatingList(credentialRating);
                                            window.scrollTo(0, 0);
                                        })
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="col-xxl-4">
                        {credentialRatingList.map(credentialRating => {
                            let credential = credentialRating.credential;
                            let rate = credentialRating.rate;
                            return (<CredentialRating 
                                vendor={credential.vendor}
                                username={credential.username}
                                displayName={credential.displayName}
                                ratingAmount={rate.amount}
                                ratingCurrency={rate.currency}
                            />)
                        })}
                    </div>
                </div>
            </LayoutAdmin>
        </>
    );
}
export default Rating;
