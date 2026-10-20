// one error for a bad credential.
// invalid_secret: client id / secret / password was rejected.
// invalid_capability: the secret works, but this account cannot do the operation (blocked account, account number mismatch).

export type AuthFailureKind = "invalid_secret" | "invalid_capability"

export class AuthError extends Error {
  kind: AuthFailureKind
  reason: string
  response: { status: number, headers?: any, data?: any }

  constructor(kind: AuthFailureKind, reason: string, cause?: any) {
    super(reason)
    this.name = "AuthError"
    this.kind = kind
    this.reason = reason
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
