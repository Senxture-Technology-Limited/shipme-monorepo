import CredentialTable from "../../components/table/CredentialTable";
import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { credentialService } from "../../services/credential.service";
import { Button, Pagination, Select } from 'antd';
import CredentialCreateDrawer from "../../components/drawer/CredentialCreateDrawer";
import CredentialUpdateDrawer from "../../components/drawer/CredentialUpdateDrawer";
import CredentialPriorityDrawer from "../../components/drawer/CredentialPriorityDrawer";
import { VENDOR_MAP } from "../../components/constants/vendor";
import { CloseOutlined } from "@ant-design/icons";

function Credential() {
  const [credentialList, setCredentialList] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, size: 30, total: 0 });
  const [credential, setCredential] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [formType, setFormType] = useState("")

  // filter
  const [partner, setPartner] = useState(null);

  const [openCreateDrawer, setOpenCreateDrawer] = useState(false);
  const [openUpdateDrawer, setOpenUpdateDrawer] = useState(false);
  const [openPriorityDrawer, setOpenPriorityDrawer] = useState(false);

  const refresh = (page, newParams = {}) => {
    setFormType("")
    setIsLoading(true)

    const isNewPartner = newParams?.newPartner !== undefined
    if (isNewPartner) setPartner(newParams.newPartner);

    credentialService.list(page, { partner: isNewPartner ? newParams.newPartner : partner }).then(resp => {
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
                    <div>
                      <Button onClick={() => { setOpenPriorityDrawer(true) }} style={{ marginRight: 8 }}>Edit Priority</Button>
                      <Button type="primary" onClick={() => { setOpenCreateDrawer(true) }}>Create</Button>
                    </div>
                  </div>

                  {
                    isLoading || <>
                      <Select
                        placeholder="Select Partner"
                        onChange={(value) => { refresh(1, { newPartner: value }) }}
                        options={Object.entries(VENDOR_MAP).map(([key, vendor]) => ({ label: vendor.name, value: key }))}
                        style={{ width: 150, marginBottom: 30 }}
                        value={partner}
                      />
                      {/* without border */}
                      {partner && <Button icon={<CloseOutlined />} onClick={() => { refresh(1, { newPartner: null }) }} style={{ border: 'none' }} />}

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
        <CredentialPriorityDrawer
          open={openPriorityDrawer}
          onClose={() => { setOpenPriorityDrawer(false) }}
          onSuccess={() => { refresh(1) }}
        />
      </LayoutAdmin>
    </>
  );
}
export default Credential;
