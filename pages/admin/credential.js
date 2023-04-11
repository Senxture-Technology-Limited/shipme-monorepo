import CredentialTable from "../../components/elements/CredentialTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";
import CredentialCreateForm from "../../components/form/CredentialCreateForm";
import CredentialUpdateForm from "../../components/form/CredentialUpdateForm";

import { useEffect, useState } from "react";
import { credentialService } from "../../services/credential.service";
import { Pagination } from 'antd';

function Credential() {
  const [credentialList, setCredentialList] = useState([]);
  const [pagination, setPagination] = useState({});
  const [credential, setCredential] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [formType, setFormType] = useState("")

  const refresh = (page) => {
    setFormType("")
    setIsLoading(true)
    credentialService.list(page).then(resp => {
      console.log(resp)
      setCredentialList(resp.data.map(result => ({ id: result.id, credential: result.attributes })))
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
            <CredentialUpdateForm
              credential={credential}
              onUpdate={(credential) => {
                credentialService.update(credential.id, { data: credential }).then(() => { refresh(); })
              }}
              onDelete={(id) => {
                credentialService.remove(id).then(() => { refresh(); })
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
              onSubmit={(fields, { resetForm }) => {
                credentialService.create({ data: fields }).then(() => {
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
              <h4 className="card-title">Credentials</h4>
            </div>

            {
              isLoading || <>
                <Pagination current={pagination.page} total={pagination.total} pageSize={pagination.pageSize} showSizeChanger={false} onChange={onCurrentPageChange} />
                <div className="bid-table">
                  <CredentialTable
                    credentialList={credentialList}
                    onModify={(credential) => {
                      setCredential(credential)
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
export default Credential;
