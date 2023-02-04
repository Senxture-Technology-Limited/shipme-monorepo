import LayoutAdmin from "../../../components/layout/LayoutAdmin";
import CredentialRating from "../../../components/elements/CredentialRating";

import { useEffect, useState } from "react";
import { shipmentOrderService } from "../../../services/shipment.order.service";
import { useRouter } from "next/router";
import AdminShipmentOrderDetails from "../../../components/elements/AdminShipmentOrderDetails";
import AdminShipmentOrderUpdateForm from "../../../components/form/AdminShipmentOrderUpdateForm";
import { rateService } from "../../../services/rate.service";

function ShipmentOrderDetails() {
  const router = useRouter();
  const orderId = router.query.id;
  console.log(router.query, orderId)

  const [order, setOrder] = useState([])
  const [isUpateForm, setIsUpdateForm] = useState(false)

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

          {
            isUpateForm ? <>
              <div className="col-xxl-12 col-xl-12 col-lg-12">
                <div className="card">
                  <div className="card-body">
                    <AdminShipmentOrderUpdateForm
                      order={order}
                    />
                  </div>
                </div>
              </div>
            </> :
              <>
                <div className="col-xxl-12 col-xl-12 col-lg-12">
                  <div className="card">
                    <div className="card-body">
                      {order ?
                        <AdminShipmentOrderDetails
                          order={order}
                          onRefreshQuotation={(order) => {
                            shipmentOrderService.update(order.id, {}, 'admin').then(resp => {
                              refresh();
                            })
                          }}
                          onUpdate={(order) => { setIsUpdateForm(true) }}
                          onSubmitReview={(order, fields) => {
                            return shipmentOrderService.submitReview(order.id, fields, 'admin').then(resp => {
                              refresh();
                            })
                          }}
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
                              const result = credentialRating.reduce((prev, curr) => {
                                return prev?.rate?.total?.negotiatedAmount < curr?.rate?.total?.negotiatedAmount
                              })
                              console.log(result)

                              setCredentialRatingList(credentialRating);
                              // setIsLoading(false);
                            })
                          }}
                        /> : null}
                    </div>
                  </div>
                </div>
              </>
          }
        </div>
      </LayoutAdmin>
    </>
  );
}
export default ShipmentOrderDetails;
