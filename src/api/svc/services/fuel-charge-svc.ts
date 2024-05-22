import { Moment } from 'moment';
import vendorFuelSurchargeDao from '../../dao/services/vendor-fuel-surcharge-dao';
import { VendorFuelSurchargeDO } from '../../dao/services/models';

export default {
  getLatestFuelCharge,
}

async function getLatestFuelCharge(params: { vendor: string, justBefore: Moment }): Promise<VendorFuelSurchargeDO> {
  const { vendor, justBefore } = params
  return vendorFuelSurchargeDao.get({
    filter: {
      vendor: vendor,
      date: { $lte: parseInt(justBefore.format('YYYYMMDD')) },
    },
    orderByList: [{ column: "date", order: "desc" }]
  })
}
