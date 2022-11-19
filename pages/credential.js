import CredentialTable from "../components/elements/CredentialTable";
import LayoutAdmin from "../components/layout/LayoutAdmin";
import CredentialCreateForm from "../components/form/CredentialCreateForm";

import { useEffect, useState } from "react";
import { credentialService } from "../services/credential.service";

function Rating() {
    const [credentialList, setCredentialList] = useState([])

    const refresh = () => {
        credentialService.list().then(resp => {
            setCredentialList(resp.data)
        });
    }

    useEffect(() => {refresh()}, []);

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
                                        credentialService.create({data: fields}).then((credentialRating) => {refresh();})
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                    <div className="col-xxl-12">
                        <div className="card-header px-0">
                            <h4 className="card-title">Credentials</h4>
                        </div>
                        <div className="bid-table">
                            <CredentialTable
                                credentialList={credentialList}
                                onDelete={(id) => {
                                    credentialService.remove(id).then((resp) => {refresh();})
                                }}
                            />
                        </div>
                    </div>
                </div>
            </LayoutAdmin>
        </>
    );
}
export default Rating;
