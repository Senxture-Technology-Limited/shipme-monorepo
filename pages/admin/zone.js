import LayoutAdmin from "../../components/layout/LayoutAdmin";

import { useEffect, useState } from "react";
import { zoneService } from "../../services/zone.service";
import { vendorService } from "../../services/vendor.service";
import { Collapse, Table } from 'antd';

const { Panel } = Collapse;

function Zone() {
  const vendorServiceMap = vendorService.getVendorServiceMap();

  const [rowList, setRowList] = useState([])
  const [titleList, setTitleList] = useState([])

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
      setTitleList([{ key: "country_alpha_2", title: "Country", dataIndex: "country_alpha_2", rowScope: 'row' }, ...tList])

      let zoneList = Object.entries(zoneMap).map(([country_alpha_2, zone]) => ({ country_alpha_2, ...zone }));
      zoneList.sort((a, b) => { return a.country_alpha_2.localeCompare(b.country_alpha_2) })
      setRowList(zoneList)
    })
  }

  useEffect(() => { refresh() }, []);

  return (
    rowList.length > 0 && titleList.length > 0 && <>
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
                <Table dataSource={rowList} columns={titleList} pagination={false} />
              </div>
            </div>
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default Zone;
