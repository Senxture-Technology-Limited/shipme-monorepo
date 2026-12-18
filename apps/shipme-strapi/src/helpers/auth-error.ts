// one error for a bad credential.
// invalid_secret: client id / secret / password was rejected.
// invalid_capability: the secret works, but this account cannot do the operation (blocked account, account number mismatch).

export type AuthFailureKind = "invalid_secret" | "invalid_capability"

export class AuthError extends Error {
  kind: AuthFailureKind
  reason: string
  // the carrier's real HTTP status. response.status is always 401 so callers treat it as an auth failure.
  status?: number
  response: { status: number, headers?: any, data?: any }

  constructor(kind: AuthFailureKind, reason: string, cause?: any) {
    super(reason)
    this.name = "AuthError"
    this.kind = kind
    this.reason = reason
    this.status = cause?.response?.status
    this.response = {
      status: 401,
      headers: cause?.response?.headers,
      data: cause?.response?.data,
    }
  }
}

export function isAuthFailure(e: any): boolean {
  return e instanceof AuthError || e?.name === "AuthError" || e?.response?.status === 401
}

export function authFailureReason(e: any): string {
  if (e?.reason) return e.reason
  if (e?.response?.headers?.apierrorcode == "111580") return "Credential is blocked"
  return "Credential details are invalid"
}

export interface AuthFailureDetail {
  status?: number
  errorCode?: string
  errorMessage?: string
}

// FedEx: data.errors[], UPS: data.response.errors[] or apierrorcode header, DHL: data.status / data.detail
export function authFailureDetail(e: any): AuthFailureDetail {
  const data = e?.response?.data
  const errors = data?.errors || data?.response?.errors || []
  const codeList = errors.map((err) => err?.code).filter((code) => !!code)
  const messageList = errors.map((err) => err?.message).filter((message) => !!message)

  if (codeList.length <= 0 && e?.response?.headers?.apierrorcode) codeList.push(e.response.headers.apierrorcode)
  if (messageList.length <= 0 && (data?.detail || data?.error_description || data?.message)) {
    messageList.push(data.detail || data.error_description || data.message)
  }

  return {
    status: e?.status || e?.response?.status,
    errorCode: codeList.join(", ") || undefined,
    errorMessage: messageList.join("; ") || undefined,
  }
}
