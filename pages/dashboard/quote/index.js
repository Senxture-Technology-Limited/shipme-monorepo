import { useState } from "react";
import ShipmentQuotationForm from "../../../components/form/ShipmentQuotationForm";
import LayoutDashboard from "../../../components/layout/LayoutDashboard";

export default function QuotePage() {
  const [user, setUser] = useState(null);

  return <LayoutDashboard
    pageTitle="Quotation"
    pageTitleSub={"Shipme HK | Shipment Quotation"}
    pageClass={"front"}
    pageSegments={[
      { name: "Dashboard", link: "/dashboard" },
      { name: "Quote", link: "/dashboard/quote" }
    ]}
    setUser={setUser}
  >
    <div className="row">
      <div className="col-12">
        <div className="card-header px-0">
          <h4 className=" mb-0">Shipment Quotation</h4>
        </div>
        <div className="row">
          <div className="col-xxl-12">
            <ShipmentQuotationForm 
              user={user}
            />
          </div>
        </div>
      </div>
    </div>
  </LayoutDashboard>
}