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
    let spCode = result?.components?.state_code
    if (!spCode) {
      const components = result?.components;
      const iso31662 = components["ISO_3166-2"];
      if (!!iso31662) {
        const iso31662Segment = iso31662[0]?.split("-");
        if (iso31662Segment?.length > 1) spCode = iso31662Segment[1];
      }
    }

    return {
      sp_code: spCode,
      city: result?.components?.city || result?.components?._normalized_city || result?.components?.county,
    }
  })
}
