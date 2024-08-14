import opencage from "../../../client/opencage/opencage";
import { AddressSpCityVO } from "../../../models/vo";

export default {
  listSpCodeAndCity,
}

async function listSpCodeAndCity(params: { countryA2: string, postalCode: string }): Promise<AddressSpCityVO[]> {
  let addrParamList = []
  if (!!params.postalCode) addrParamList.push(params.postalCode);
  if (!!params.countryA2) addrParamList.push(params.countryA2);

  const resp = await opencage.search(addrParamList.join(","))
  return resp.map((result) => {
    return {
      country: result?.components?.country_code?.toUpperCase(),
      sp_code: result?.components?.state_code,
      city: result?.components?.city || result?.components?._normalized_city || result?.components.town || result?.components?.village || result?.components?.county,
    }
  })
}
