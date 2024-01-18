import { Channel } from "../../../helpers/model"
import { getPartner } from "../../../partner/partner"

export default {
  listChannel: async ({ credential }): Promise<Channel[]> => {
    return getPartner(credential.partner).listChannel({ credential })
  }
}
