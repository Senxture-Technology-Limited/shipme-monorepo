import { getPartner } from "../../../partner/partner"

export default {
  listChannel: async ({ credential }): Promise<string[]> => {
    return getPartner(credential.partner).listChannel({ credential })
  }
}
