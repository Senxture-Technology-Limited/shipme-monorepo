import moment from "moment"
import { ERRORS, Result } from "../helpers/constants"


export abstract class BaseClient {
  baseUrl: string

  constructor({ baseUrl }: { baseUrl: string }) {
    this.baseUrl = baseUrl
  }

  /* Internal */

  _tokenMap: TokenMap = {}

  async _getCachedToken({ credential }): Promise<Token> {
    // Try to get token
    let token = this._tokenMap[credential.id]

    // refresh token if expired
    if (!token || token.expiredAt?.isBefore(moment())) {
      token = await this._getToken({ credential: credential })
      this._tokenMap[credential.id] = token
    }

    // return token
    return token
  }

  /* To be implemented */

  abstract _getToken({ credential }): Promise<Token>
}

export interface Token {
  token: any
  expiredAt?: moment.Moment
}

interface TokenMap {
  [key: string]: Token;
}