import moment from "moment";
import { Timeline } from "antd";

// Tracking = order.tracking 
export default function ShipmentOrderTracking({ tracking }) {
  if (tracking.status == "error") {
    return <>ERROR, Please find admin</>
  }

  return <>
    {tracking.status?.toUpperCase()}
    <Timeline
      mode="left"
      items={(tracking.activityList || []).map((activity, k) => {
        const address = activity.address || {}
        let display = address.countryA2 || address.countryA3
        if (!!address.city) display = `${address.city}, ${display}`

        var dateTime = moment.tz(activity.unixMillis, "Asia/Hong_Kong");

        return {
          label: <>
            <strong>{dateTime.format('YYYY-MM-DD')}</strong><br />
            <p>{dateTime.format('hh:mm A')}</p>
          </>,
          children: <>
            <strong>{activity.description}</strong><br />
            <p>{display}</p>
          </>
        }
      })}
    />
  </>
}