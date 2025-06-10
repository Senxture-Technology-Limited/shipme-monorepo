import CredentialTable from "../../components/table/CredentialTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { credentialService } from "../../services/credential.service";
import { Button, Pagination } from 'antd';
import CredentialCreateDrawer from "../../components/drawer/CredentialCreateDrawer";
import CredentialUpdateDrawer from "../../components/drawer/CredentialUpdateDrawer";

function Credential() {
  const [credentialList, setCredentialList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, size: 30, total: 0 });
  const [credential, setCredential] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [formType, setFormType] = useState("")

  const [openCreateDrawer, setOpenCreateDrawer] = useState(false);
  const [openUpdateDrawer, setOpenUpdateDrawer] = useState(false);

  const refresh = (page) => {
    setFormType("")
    setIsLoading(true)
    credentialService.list(page).then(resp => {
      let newPagination = resp.meta?.pagination
      setCredentialList(resp.data.map(result => ({ id: result.id, credential: result.attributes })))
      setPagination({ page: newPagination.page, size: newPagination.pageSize, total: newPagination.total })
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
                      <CredentialTable
                        credentialList={credentialList}
                        onModify={(credential) => {
                          setCredential(credential)
                          setOpenUpdateDrawer(true)
                        }}
                        pagination={pagination}
                        onPageChange={(page) => { refresh(page) }}
                      />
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
