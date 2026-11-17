import PartnerRequestResponseDAO from "../api/dao/services/PartnerRequestResponseDAO";
import { SOURCE, SOURCE_TYPE } from "../helpers/constants";
import { isAuthFailure } from "../helpers/auth-error";

export interface PickupHttpResponse {
  status: number
  headers?: any
  data: any
}

// HTTP errors are returned, not thrown, so callers can read the carrier's error body. Auth failures still throw.
export async function sendPickupRequest(params: {
  partner: string,
  partnerVersion: string,
  method: string,
  url: string,
  body?: any,
  orderId: string,
  send: () => Promise<any>,
}): Promise<PickupHttpResponse> {
  const { partner, partnerVersion, method, url, body, orderId, send } = params

  const record = await PartnerRequestResponseDAO.create({
    partner: partner,
    partner_version: partnerVersion,
    url: `${method} ${url}`,
    request: body ?? null,
    response: null,
    source: SOURCE.ORDER,
    source_type: SOURCE_TYPE.PICKUP,
    source_id: orderId,
  })

  let resp: PickupHttpResponse
  try {
    const result = await send()
    resp = { status: result?.status, headers: result?.headers, data: result?.data }
  } catch (e) {
    if (!e?.response) throw e
    resp = { status: e.response.status, headers: e.response.headers, data: e.response.data }
    if (isAuthFailure(e)) {
      await saveResponse(record?.id, resp)
      throw e
    }
  }

  await saveResponse(record?.id, resp)
  return resp
}

export function isSuccessStatus(status: number): boolean {
  return status >= 200 && status < 300
}

async function saveResponse(id: number, resp: PickupHttpResponse) {
  if (!id) return
  await PartnerRequestResponseDAO.updateById({
    id: id,
    params: { response: { status: resp.status, headers: resp.headers, data: resp.data } },
  })
}
