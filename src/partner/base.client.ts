import moment from "moment"
import { ERRORS, Result } from "../helpers/constants"
import { Mutex } from "async-mutex";
import { ObjectWithLock } from "../helpers/lock";


export abstract class BaseClient {

  /* Internal */

  protected _tokenMap: TokenMap = {}
  protected _tokenMapLock = new Mutex();

  protected async _getCachedToken({ credential }): Promise<Token> {
    const release = await this._tokenMapLock.acquire();

    try {
      let token = this._tokenMap[credential.id]

      if (!token || token.expiredAt?.isBefore(moment())) {
        // refresh token if expired / not exists
        return this._refreshToken({ credential: credential })
      }

      return token
    } finally {
      release();
    }
  }
  protected async _refreshToken({ credential }: { credential: any }): Promise<Token> {
    const release = await this._tokenMapLock.acquire();

    try {
      const token = await this._exchangeToken({ credential: credential })
      this._tokenMap[credential.id] = token
      return token
    } finally {
      release();
    }
  }

  /* To be implemented */

  protected abstract _exchangeToken({ credential }): Promise<Token>
}

export interface Token {
  token: any
  expiredAt?: moment.Moment
}

export interface TokenMap {
  [key: string]: Token;
}

export class TokenMapWithLock {
  protected tokenMap: ObjectWithLock<TokenMap, any>;

  constructor({ exchangeTokenFunc }: {
    exchangeTokenFunc: ({ credential }) => Promise<Token>
  }) {
    this.tokenMap = new ObjectWithLock<TokenMap, any>({
      obj: {},
      getter: async ({ obj, meta }: { obj: TokenMap, meta: any }) => {
        const credential = meta;

        let token = obj[credential.id]
        return (!token || token.expiredAt?.isBefore(moment())) ? null : token;
      },
      setter: async ({ obj, meta }: { obj: TokenMap, meta: any }) => {
        const credential = meta;
        const token = await exchangeTokenFunc({ credential: meta })
        obj[credential.id] = token
        return token
      },
    })
  }

  async getCachedToken({ credential }): Promise<Token> {
    return this.tokenMap.get(credential)
  }

  async refreshToken({ credential }: { credential: any }): Promise<Token> {
    return this.tokenMap.set(credential)
  }
}