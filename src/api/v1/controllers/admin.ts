import addressSvc from "../../svc/services/address-svc";

export default {
  addressSpCityList,
};

async function addressSpCityList(ctx, next) {
  const { country_a2, postal_code } = ctx.request.body
  const resp = await addressSvc.listSpCodeAndCity({ countryA2: country_a2, postalCode: postal_code })
  ctx.body = resp;
}
