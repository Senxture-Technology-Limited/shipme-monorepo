
export default function ShipmentOrderError({ order }) {
  let display_err = order?.display_err || {}

  let quotation_err = display_err?.quotation
  let vendor_err = display_err?.order || order?.vendor_err?.apierrormsg || order?.vendor_err?.body?.message || order?.vendor_err?.message
  let pickup_err = display_err?.pickup || order?.pickup_err?.headers?.apierrormsg

  if (vendor_err == 'ORGORDEST.SPECIALSERVICES.NOTALLOWED') {
    vendor_err = 'Current destination does not allow service point delivery';
  }

  return (
    <>
      {quotation_err ? <a className="text-danger">ERROR (Quotation): {`${quotation_err}`}</a> : null}
      {
        order.vendor_resp ? <></> : <>
          {vendor_err ? <a className="text-danger">ERROR (Order): {`${vendor_err}`}</a> : null}
        </>
      }
      {
        order.pickup_resp ? <></> : <>
          {pickup_err ? <a className="text-danger">ERROR (Pickup): {`${pickup_err}`}</a> : null}
        </>
      }
    </>
  )
}