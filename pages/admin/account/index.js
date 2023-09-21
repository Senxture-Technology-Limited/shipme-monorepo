import AccountTable from "../../../components/elements/AccountTable";
import LayoutAdmin from "../../../components/layout/LayoutAdmin";
import AccountCreateForm from "../../../components/form/AccountCreateForm";
import AccountUpdateForm from "../../../components/form/AccountUpdateForm";

import { useEffect, useState } from "react";
import { userService } from "../../../services/user.service";
import { userTierService } from "../../../services/user.tier.service";
import { useRouter } from 'next/router'
import { Pagination } from 'antd';

function Account() {
  const [accountList, setAccountList] = useState([])
  const [account, setAccount] = useState({});
  const [formType, setFormType] = useState("")
  const [thisUser, setThisUser] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pagination, setPagination] = useState({ pageSize: 25 });

  const [userTierList, setUserTierList] = useState([]);
  const [userTierMap, setUserTierMap] = useState([]);

  const refresh = (page, limit) => {
    userService.count().then(count => {
      setPagination({ ...pagination, total: count })
    })
    userService.list(page, limit).then(users => {
      setAccountList((users || []).map(user => ({ id: user.id, account: user })))
      setPagination({ ...pagination, page: page })
      setIsLoading(false)
    });
    userTierService.list(1, 99999).then(resp => {
      setUserTierList(resp?.data.map(result => ({ id: result.id, userTier: result.attributes })))
      setUserTierMap(resp?.data.reduce((obj, result) => { obj[result.id] = result.attributes; return obj }, {}))
    });
    setIsLoading(true)
    setFormType("")
  }

  const router = useRouter()
  const reload = () => {
    router.reload(window.location.pathname)
  }

  const onCurrentPageChange = (page) => {
    setPagination({ ...pagination, page: page })
  }

  useEffect(() => {
    userService.getThisUser('admin')?.then(user => { setThisUser(user) })
    refresh(pagination.page, pagination.limit)
  }, [pagination.page, pagination.limit]);

  const getForm = () => {
    switch (formType) {
      case "update":
        return (
          <>
            <AccountUpdateForm
              account={account}
              userTierList={userTierList}
              onUpdate={(account) => {
                console.log("On Update")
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
              userTierList={userTierList}
              onSubmit={(fields, { resetForm }) => {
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

            {
              isLoading || <>
                <Pagination current={pagination.page} total={pagination.total} pageSize={pagination.pageSize} showSizeChanger={false} onChange={onCurrentPageChange} />
                <div className="bid-table">
                  <AccountTable
                    accountList={accountList}
                    userTierMap={userTierMap}
                    onModify={(account) => {
                      setAccount(account)
                      setFormType("update")
                    }}
                  />
                </div>
                <br />
                <Pagination current={pagination.page} total={pagination.total} pageSize={pagination.pageSize} showSizeChanger={false} onChange={onCurrentPageChange} />
              </>
            }
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default Account;
