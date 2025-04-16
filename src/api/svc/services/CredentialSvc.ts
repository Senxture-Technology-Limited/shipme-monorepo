import { Channel, Credential } from "../../../helpers/model"
import { getPartner } from "../../../partner/partner"

export default {
  listChannel: async ({ credential }): Promise<Channel[]> => {
    return getPartner(credential.partner).listChannel({ credential })
  },
  sanitize: async ({ credential }): Promise<any> => {
    return {
      "id": credential.id,
      "partner": credential.partner,
      "partner_version": credential.partner_version,
      "display_name": credential.display_name,
      "account_no": credential.account_no,
    }
  }
}
