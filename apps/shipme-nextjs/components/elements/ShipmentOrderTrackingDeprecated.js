import moment from "moment";
import { Timeline } from "antd";

// Tracking = order.tracking 
export default function ShipmentOrderTrackingDeprecated({ tracking }) {
  return <Timeline
    mode="left"
    items={(tracking.activity || []).map((activity, k) => {
      const address = activity.location?.address || {}
      let display = address.countryCode
      if (!!address.city) display = `${address.city}, ${display}`

      var dateTime = moment(activity.date + activity.time, "YYYYMMDDHHmmss");

      return {
        label: <>
          <strong>{dateTime.format('YYYY-MM-DD')}</strong><br />
          <p>{dateTime.format('hh:mm A')}</p>
        </>,
        children: <>
          <strong>{activity.status?.description}</strong><br />
          <p>{display}</p>
        </>
      }
    })}
  />
}