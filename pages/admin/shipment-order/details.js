import AdminShipmentOrderTable from "../../../components/elements/AdminShipmentOrderTable";
import LayoutAdmin from "../../../components/layout/LayoutAdmin";
import CredentialRating from "../../../components/elements/CredentialRating";

import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";
import { useRouter } from "next/router";
import AdminShipmentOrderDetails from "../../../components/elements/AdminShipmentOrderDetails";
import { rateService } from "../../../services/rate.service";

function ShipmentOrderDetails() {
  const router = useRouter();
  const orderId = router.query.id;
  console.log(router.query, orderId)

  const [order, setOrder] = useState([])
  const [credentialRatingList, setCredentialRatingList] = useState([])

  const refresh = () => {
    shipmentOrderService.getById(orderId, 'admin').then(resp => { setOrder(resp) });
  }

  useEffect(() => {
    if (!router.isReady) return;
    refresh();
  }, [router.isReady]);

  return (
    <>
      <LayoutAdmin
        pageTitleSub={"Admin Panel"}
        pageClass={"admin"}
        parent={"Home"}
        child={"Dashboard"}
      >
        <div className="row">
          <div className="col-xxl-7 col-xl-7 col-lg-7">
            <div className="card">
              <div className="card-body">
                {order ?
                  <AdminShipmentOrderDetails
                    order={order}
                    onQuote={(order) => {
                      // setIsLoading(true);
                      rateService.quote({   
                        fromPostalCode: order.shipper_postcode,
                        fromCountryCode: order.shipper_country_a2,
                        fromStateProvinceCode: order.shipper_spcode,
                        fromCity: order.shipper_city,
                        toPostalCode: order.receiver_postcode,
                        toCountryCode: order.receiver_country_a2,
                        toStateProvinceCode: order.receiver_spcode,
                        toCity: order.receiver_city,

                        signatureType: order.signature_type,
                        declaredValue: order.declared_val_amt,
                        dutyAndTaxPayer: order.tnd_pay_by,

                        packages: order.packages,
                        service: order.service,
                      }, 'admin').then((credentialRating) => {
                        setCredentialRatingList(credentialRating);
                        // setIsLoading(false);
                      })
                    }}
                  /> : null}
              </div>
            </div>
          </div>
          <div className="col-xxl-5">
            {credentialRatingList != null && credentialRatingList != undefined ? credentialRatingList.map(credentialRating => {
              if (credentialRating == null || credentialRating == undefined) {
                return null;
              }

              let credential = credentialRating.credential;
              return (<CredentialRating
                vendor={credential.vendor}
                username={credential.username}
                displayName={credential.displayName}
                rate={credentialRating.rate}
                billing={credentialRating.billing}
              />)
            }) : null}
          </div>
        </div>
      </LayoutAdmin>
    </>
  );
}
export default ShipmentOrderDetails;
