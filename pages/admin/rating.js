import CredentialRating from "../../components/elements/CredentialRating";
import LayoutAdmin from "../../components/layout/LayoutAdmin";
import ShipmentRatingForm from "../../components/form/ShipmentRatingForm";

import { useState } from "react";
import { rateService } from "../../services/rate.service";

function Rating() {
    const [credentialRatingList, setCredentialRatingList] = useState([])
    const [isLoading, setIsLoading] = useState(false)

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
                                        rateService.quote(fields).then((credentialRating) => {
                                            setCredentialRatingList(credentialRating);
                                            setIsLoading(false);
                                        })
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="col-xxl-5">
                        {credentialRatingList != null && credentialRatingList != undefined ? credentialRatingList.map(credentialRating => {
                            if (credentialRating == null || credentialRating == undefined) {
                                return null;
                            }

                            let credential = credentialRating.credential;
                            return (<CredentialRating 
                                vendor={credential.vendor}
                                username={credential.username}
                                displayName={credential.displayName}
                                rate={credentialRating.rate}
                                billing={credentialRating.billing}
                            />)
                        }): null}
                    </div>
                </div>
            </LayoutAdmin>
        </>
    );
}
export default Rating;
