import opencage from "../../../client/opencage/opencage";
import { AddressSpCityVO } from "../../../models/vo";

export default {
  listSpCodeAndCity,
}

async function listSpCodeAndCity(params: { countryA2: string, postalCode: string }): Promise<AddressSpCityVO[]> {
  const resp = await opencage.search(`${params.postalCode},${params.countryA2}`)
  return resp.map((result) => {
    return {
      sp_code: result?.components?.state_code,
      city: result?.components?.city || result?.components?._normalized_city || result?.components?.county,
    }
  })
}
