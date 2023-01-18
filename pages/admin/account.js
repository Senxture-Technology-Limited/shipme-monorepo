import AccountTable from "../../components/elements/AccountTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";
import AccountCreateForm from "../../components/form/AccountCreateForm";
// import AccountUpdateForm from "../../components/form/AccountUpdateForm";

import { useEffect, useState } from "react";
import { userService } from "../../services/user.service";

function Account() {
    const [accountList, setAccountList] = useState([])
    const [account, setAccount] = useState({});
    const [formType, setFormType] = useState("")

    const refresh = () => {
        setFormType("")
        userService.list().then(users => {
            setAccountList(users.map(user => ({id: user.id, account: user})))
        });
    }

    useEffect(() => {refresh()}, []);

    const getForm = () => {
        switch (formType) {
            case "update":
                return (
                    <>
                        {/* <AccountUpdateForm
                            account={account}
                            onUpdate={(account) => {
                                accountService.update(account.id, {data: account}).then(() => {refresh();})
                            }}
                            onDelete={(id) => {
                                accountService.remove(id).then(() => {refresh();})
                            }}
                            onCancel={() => {
                                refresh()
                            }}
                        /> */}
                    </>
                )
            case "create":
            default:
                return (
                    <>
                        <AccountCreateForm
                            onSubmit={(fields, {resetForm}) => {
                                accountService.create({data: fields}).then(() => {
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
                            <h4 className="card-title">Accounts</h4>
                        </div>
                        <div className="bid-table">
                            <AccountTable
                                accountList={accountList}
                                onModify={(account) => {
                                    setAccount(account)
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
export default Account;
