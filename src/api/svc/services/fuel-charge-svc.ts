import moment from "moment-timezone"
import fuelSurchargeDao from "../../dao/services/fuel-surcharge-dao"

export default {
  getLatestFuelCharge,
}

async function getLatestFuelCharge({ vendor, justBefore }: { vendor: string, justBefore: Date }) {
  switch (vendor) {
    // TODO: OMG implement other vendor (e.g. dhl, fedex)
    case 'ups':
    default:
      return await fuelSurchargeDao.get({
        filter: { date: { $lte: parseInt(moment(justBefore).format('YYYYMMDD')) } },
        orderBy: { column: 'date', order: 'desc' },
      })
  }
}
