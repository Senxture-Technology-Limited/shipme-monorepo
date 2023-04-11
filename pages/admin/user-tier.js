import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { userTierService } from "../../services/user.tier.service";
import { Pagination } from 'antd';
import UserTierCreateForm from "../../components/form/UserTierCreateForm";
import UserTierUpdateForm from "../../components/form/UserTierUpdateForm";
import UserTierTable from "../../components/elements/UserTierTable";

function UserTier() {
  const [userTierList, setUserTierList] = useState([]);
  const [pagination, setPagination] = useState({});
  const [userTier, setUserTier] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [formType, setFormType] = useState("")

  const refresh = (page) => {
    setFormType("")
    setIsLoading(true)
    userTierService.list(page).then(resp => {
      setUserTierList(resp.data.map(result => ({ id: result.id, userTier: result.attributes })))
      setPagination(resp.meta.pagination)
      setIsLoading(false)
    });
  }

  const onCurrentPageChange = (page) => {
    setPagination({ ...pagination, page: page })
  }

  useEffect(() => { refresh(pagination.page) }, [pagination.page]);

  const getForm = () => {
    switch (formType) {
      case "update":
        return (
          <>
            <UserTierUpdateForm
              userTier={userTier}
              onUpdate={(userTier) => {
                userTierService.update(userTier.id, { data: userTier }).then(() => { refresh(); })
              }}
              onDelete={(id) => {
                userTierService.remove(id).then(() => { refresh(); })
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
            <UserTierCreateForm
              onSubmit={(fields, { resetForm }) => {
                userTierService.create({ data: fields }).then(() => {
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
              <h4 className="card-title">User Tiers</h4>
            </div>

            {
              isLoading || <>
                <Pagination current={pagination.page} total={pagination.total} pageSize={pagination.pageSize} showSizeChanger={false} onChange={onCurrentPageChange} />
                <div className="bid-table">
                  <UserTierTable
                    userTierList={userTierList}
                    onModify={(userTier) => {
                      setUserTier(userTier)
                      setFormType("update")
                    }}
                  />
                </div>
                <br/>
                <Pagination current={pagination.page} total={pagination.total} pageSize={pagination.pageSize} showSizeChanger={false} onChange={onCurrentPageChange} />
              </>
            }

          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default UserTier;
