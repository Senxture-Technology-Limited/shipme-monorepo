import CredentialRating from "../components/elements/CredentialRating";
import LayoutAdmin from "../components/layout/LayoutAdmin";
import ShipmentRatingForm from "../components/form/ShipmentRatingForm";

import { userService } from '../services/user.service';
import { useState } from "react";

import axios from 'axios';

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
                                        // set content-type header and data as json in args parameter
                                        let config = {
                                            headers: {
                                                "Content-Type": "application/json",
                                                "Authorization": `Bearer ${userService.userValue.jwt}`,
                                            }
                                        }
                                        let reqBody = fields
                                        axios.post("http://localhost:1337/api/rating", reqBody, config)
                                            .then((resp) => {
                                                setCredentialRatingList(resp.data);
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
