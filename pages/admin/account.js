import AccountTable from "../../components/elements/AccountTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";
import AccountCreateForm from "../../components/form/AccountCreateForm";
import AccountUpdateForm from "../../components/form/AccountUpdateForm";

import { useEffect, useState } from "react";
import { userService } from "../../services/user.service";
import { useRouter } from 'next/router'

function Account() {
    const [accountList, setAccountList] = useState([])
    const [account, setAccount] = useState({});
    const [formType, setFormType] = useState("")
    const [thisUser, setThisUser] = useState(null);

    const refresh = () => {
      userService.list().then(users => {
        setAccountList((users || []).map(user => ({id: user.id, account: user})))
      });
      setFormType("")
    }

    const router = useRouter()
    const reload = () => {
      router.reload(window.location.pathname)
    }

    useEffect(() => {
      userService.getThisUser('admin')?.then(user => {setThisUser(user)})
      refresh()
    }, []);

    const getForm = () => {
        switch (formType) {
            case "update":
                return (
                  <>
                    <AccountUpdateForm
                      account={account}
                      onUpdate={(account) => {
                        userService.update(account.id, account).then(() => {
                          account.id == thisUser.id ? reload() : refresh();
                        })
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
                      <AccountCreateForm
                        onSubmit={(fields, {resetForm}) => {
                          fields.username = fields.email
                          userService.create(fields).then(() => {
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
