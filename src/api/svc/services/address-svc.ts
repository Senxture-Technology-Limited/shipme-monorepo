import opencage from "../../../client/opencage/opencage";
import { AddressSpCityVO } from "../../../models/vo";

export default {
  listSpCodeAndCity,
}

function normalizeEnglishCityName(city?: string): string {
  return city?.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim() || "";
}

async function listSpCodeAndCity(params: { countryA2: string, postalCode: string }): Promise<AddressSpCityVO[]> {
  let addrParamList = []
  if (!!params.postalCode) addrParamList.push(params.postalCode);
  if (!!params.countryA2) addrParamList.push(params.countryA2);

  const resp = await opencage.search(addrParamList.join(","), params.countryA2)
  return resp.map((result) => {
    const city = result?.components?._normalized_city || result?.components?.city || result?.components.town || result?.components?.village || result?.components?.county
    return {
      country: result?.components?.country_code?.toUpperCase(),
      sp_code: result?.components?.state_code,
      city: normalizeEnglishCityName(city),
    }
  })
}
