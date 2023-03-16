import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { shipmentOrderService } from "../../../services/shipment.order.service";
import { credentialService } from "../../../services/credential.service";

const UpsCopyPdf = dynamic(() => import("../../../components/pdf/UpsCopyPdf"), { ssr: false });
const DefaultPath = "/admin/shipment-order";

function UpsCopyPdfPage() {
  const router = useRouter();
  const orderId = router.query.id;

  const [order, setOrder] = useState(null)
  const [credential, setCredential] = useState(null)

  useEffect(() => {
    if (!router.isReady) return;
    if (!orderId) {
      router.push(DefaultPath);
      return;
    }

    shipmentOrderService.getById(orderId, 'admin').then(order => {
      if (!order || !order.vendor_resp) {
        router.push(DefaultPath);
        return;
      }
      setOrder(order)

      credentialService.get(order.credential_rating.credential.id).then(credentialResp => {
        setCredential(credentialResp.data.attributes);
      })
    });
  }, [router.isReady])

  return (
    <div>
      <UpsCopyPdf order={order} credential={credential} />
    </div>
  );
}

export default UpsCopyPdfPage;
