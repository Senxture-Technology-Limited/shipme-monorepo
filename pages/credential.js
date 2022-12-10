import CredentialTable from "../components/elements/CredentialTable";
import LayoutAdmin from "../components/layout/LayoutAdmin";
import CredentialCreateForm from "../components/form/CredentialCreateForm";
import CredentialUpdateForm from "../components/form/CredentialUpdateForm";

import { useEffect, useState } from "react";
import { credentialService } from "../services/credential.service";

function Rating() {
    const [credentialList, setCredentialList] = useState([])
    const [credential, setCredential] = useState({});
    const [formType, setFormType] = useState("")

    const refresh = () => {
        setFormType("")
        credentialService.list().then(resp => {
            setCredentialList(resp.data.map(result => ({id: result.id, credential: result.attributes})))
        });
    }

    useEffect(() => {refresh()}, []);

    const getForm = () => {
        switch (formType) {
            case "update":
                return (
                    <>
                        <CredentialUpdateForm
                            credential={credential}
                            onUpdate={(credential) => {
                                credentialService.update(credential.id, {data: credential}).then(() => {refresh();})
                            }}
                            onDelete={(id) => {
                                credentialService.remove(id).then(() => {refresh();})
                            }}
                            onCancel={() => {
                                refresh()
                            }}
                        />
                    </>
                )
            case "create":
            default:
                return (
                    <>
                        <CredentialCreateForm
                            onSubmit={(fields, {resetForm}) => {
                                credentialService.create({data: fields}).then(() => {
                                    refresh();
                                    resetForm();
                                })
                            }}
                        />
                    </>
                )
        }
    }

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
                                {getForm()}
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
                                onModify={(credential) => {
                                    setCredential(credential)
                                    setFormType("update")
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
