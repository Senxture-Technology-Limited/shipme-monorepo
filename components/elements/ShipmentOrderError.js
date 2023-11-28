
export default function ShipmentOrderError({ order }) {
  let vendor_err = order?.vendor_err?.apierrormsg || order?.vendor_err?.body?.message || order?.vendor_err?.message
  let pickup_err = order?.pickup_err?.headers?.apierrormsg

  return (
    <>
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