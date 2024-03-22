import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { zoneService } from "../../services/zone.service";
import { pssService } from "../../services/pss.service";
import { Collapse, Table, Tab, Tabs } from 'antd';
import { vendorService } from "../../services/vendor.service";

const { Panel } = Collapse;

function Zone() {
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const [upsZoneRowList, setUpsZoneRowList] = useState([])
  const [upsZoneTitleList, setUpsZoneTitleList] = useState([])

  const [upsPssRowList, setUpsPssRowList] = useState([])
  const [upsPssTitleList, setUpsPssTitleList] = useState([])

  const refresh = () => {
    zoneService.list().then(resp => {
      let zoneMap = {}
      let titleMap = {}

      resp.forEach((record) => {
        const key = `${record.vendor};${record.delivery_type}`
        if (!titleMap[key]) titleMap[key] = `${record.vendor.toUpperCase()} (${record.delivery_type.toUpperCase()})`

        if (!zoneMap[record.country_alpha_2]) zoneMap[record.country_alpha_2] = {}
        zoneMap[record.country_alpha_2][key] = record.zone_code
      })

      let tList = Object.entries(titleMap).map(([key, title]) => ({ key, title, dataIndex: key }));
      tList.sort((a, b) => { return a.key.localeCompare(b.key) })
      setUpsZoneTitleList([{ key: "country_alpha_2", title: "Country", dataIndex: "country_alpha_2", rowScope: 'row' }, ...tList])

      let zoneList = Object.entries(zoneMap).map(([country_alpha_2, zone]) => ({ country_alpha_2, ...zone }));
      zoneList.sort((a, b) => { return a.country_alpha_2.localeCompare(b.country_alpha_2) })
      setUpsZoneRowList(zoneList)
    })

    pssService.list().then(resp => {
      let pssMap = {}
      let titleMap = {}

      resp.forEach((record) => {
        const key = `${record.vendor};${record.service};${record.delivery_type}`
        const service = vendorServiceMap[`${record.vendor};${record.service}`]
        console.log("OMG", record, service)
        if (!titleMap[key]) titleMap[key] = `${service} (${record.delivery_type.toUpperCase()})`

        if (!pssMap[record.country_alpha_2]) pssMap[record.country_alpha_2] = {}
        pssMap[record.country_alpha_2][key] = record.pss
      })

      let tList = Object.entries(titleMap).map(([key, title]) => ({ key, title, dataIndex: key }));
      tList.sort((a, b) => { return a.key.localeCompare(b.key) })
      setUpsPssTitleList([{ key: "country_alpha_2", title: "Country", dataIndex: "country_alpha_2", rowScope: 'row' }, ...tList])

      let pssList = Object.entries(pssMap).map(([country_alpha_2, pss]) => ({ country_alpha_2, ...pss }));
      pssList.sort((a, b) => { return a.country_alpha_2.localeCompare(b.country_alpha_2) })
      setUpsPssRowList(pssList)
    })
  }

  useEffect(() => { refresh() }, []);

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
                <Tabs defaultActiveKey="1" items={[
                  {
                    key: 1,
                    label: "Zone",
                    children: upsZoneRowList.length > 0 && upsZoneTitleList.length > 0 &&
                      <Table dataSource={upsZoneRowList} columns={upsZoneTitleList} pagination={false} scroll={{ x: 500 }} />
                  },
                  {
                    key: 2,
                    label: "PSS",
                    children: upsPssRowList.length > 0 && upsPssTitleList.length > 0 &&
                      <Table dataSource={upsPssRowList} columns={upsPssTitleList} pagination={false} scroll={{ x: 1000 }} />
                  }
                ]} />
              </div>
            </div>
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default Zone;
