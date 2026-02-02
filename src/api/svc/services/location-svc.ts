import { LocationResult, LocationReq } from "../../../helpers/model"
import { getPartner } from "../../../partner/partner"
import CredentialDAO from "../../dao/services/CredentialDAO"

export default {
  listLocation: async ({ partner, location }: { partner: string, location: LocationReq }): Promise<LocationResult[]> => {
    const credential = await CredentialDAO.getCredentialByVendor(partner)
    if (!credential) {
      throw new Error(`No public credential found for partner: ${partner}`)
    }
    return getPartner(partner).listLocation({ location })
  },
}
