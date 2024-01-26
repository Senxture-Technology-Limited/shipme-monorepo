import { useEffect, useState } from "react";
import LayoutAdmin from "../../components/layout/LayoutAdmin";

const { default: errorService } = require("../../services/error.service");
import { Table, Tabs } from 'antd';

export default function Settings() {
  return <>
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
              <Tabs defaultActiveKey="1" items={[
                {
                  key: 1,
                  label: "Error",
                  children: <Error />
                },
              ]} />
            </div>
          </div>
        </div>
      </div>
    </LayoutAdmin>
  </>
}

function Error() {
  const [errorList, setErrorList] = useState([])

  const refresh = () => {
    errorService.all().then((errorList) => { setErrorList(Object.values(errorList.data || {})); })
  }

  useEffect(() => { refresh() }, []);

  return <Table
    dataSource={errorList}
    columns={[
      { key: "error.code", title: "Code", dataIndex: "code" },
      { key: "error.explaination", title: "Explaination", dataIndex: "explaination" },
      { key: "error.message", title: "Display Message", dataIndex: "message" },
    ]}
    pagination={false}
  // scroll={{ x: 500 }}
  />
}
