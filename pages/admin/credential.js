import CredentialTable from "../../components/elements/CredentialTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";
import CredentialUpdateForm from "../../components/form/CredentialUpdateForm";

import { useEffect, useState } from "react";
import { credentialService } from "../../services/credential.service";
import { Button, Pagination } from 'antd';
import CredentialForm from "../../components/form/CredentialForm";
import CredentialCreateDrawer from "../../components/drawer/CredentialCreateDrawer";
import CredentialUpdateDrawer from "../../components/drawer/CredentialUpdateDrawer";

function Credential() {
  const [credentialList, setCredentialList] = useState([]);
  const [pagination, setPagination] = useState({});
  const [credential, setCredential] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [formType, setFormType] = useState("")

  const [openCreateDrawer, setOpenCreateDrawer] = useState(false);
  const [openUpdateDrawer, setOpenUpdateDrawer] = useState(false);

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
                <div className="col-xxl-12">
                  <div className="card-header px-0">
                    <h4 className="card-title">Credentials</h4>
                    <Button type="primary" onClick={() => { setOpenCreateDrawer(true) }}>Create</Button>
                  </div>

                  {
                    isLoading || <>
                      <Pagination current={pagination.page} total={pagination.total} pageSize={pagination.pageSize} showSizeChanger={false} onChange={onCurrentPageChange} />
                      <div className="bid-table">
                        <CredentialTable
                          credentialList={credentialList}
                          onModify={(credential) => {
                            setCredential(credential)
                            setOpenUpdateDrawer(true)
                          }}
                        />
                      </div>
                      <br />
                      <Pagination current={pagination.page} total={pagination.total} pageSize={pagination.pageSize} showSizeChanger={false} onChange={onCurrentPageChange} />
                    </>
                  }

                </div>
              </div>
            </div>
          </div>
        </div>

        <CredentialCreateDrawer
          open={openCreateDrawer}
          onClose={() => { setOpenCreateDrawer(false) }}
          onSuccess={() => { refresh(1) }}
        />
        <CredentialUpdateDrawer
          credential={credential}
          open={openUpdateDrawer}
          onClose={() => { setOpenUpdateDrawer(false) }}
          onSuccess={() => { refresh(1) }}
        />
      </LayoutAdmin>
    </>
  );
}
export default Credential;
