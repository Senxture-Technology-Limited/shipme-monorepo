import CredentialRating from "../components/elements/CredentialRating";
import LayoutAdmin from "../components/layout/LayoutAdmin";
import CredentialCreateForm from "../components/form/CredentialCreateForm";

import { useState } from "react";
import { credentialService } from "../services/credential.service";

function Rating() {
    const [credentialList, setCredentialList] = useState([])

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
                    <div className="col-xxl-12 col-xl-12 col-lg-12">
                        <div className="card">
                            <div className="card-body">
                                <CredentialCreateForm
                                    onSubmit={(fields) => {
                                        credentialService.create(fields).then((credentialRating) => {
                                            setCredentialList(credentialRating);
                                            window.scrollTo(0, 0);
                                        })
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="col-xxl-12">
                        {credentialList.map(credential => {
                            // TODO : generate credential table, with remove button
                        })}
                    </div>
                </div>
            </LayoutAdmin>
        </>
    );
}
export default Rating;
