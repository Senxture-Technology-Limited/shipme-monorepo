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
  protected _tokenMap: TokenMap = {};
  protected _tokenMapLock = new Mutex();
  protected _exchangeTokenFunc: ({ credential }) => Promise<Token>

  constructor({ exchangeTokenFunc }: {
    exchangeTokenFunc: ({ credential }) => Promise<Token>
  }) {
    this._exchangeTokenFunc = exchangeTokenFunc;
  }

  async getTokenWithLock({ credential }): Promise<Token> {
    const release = await this._tokenMapLock.acquire();
    try {
      let token = this._tokenMap[credential.id]
      if (!token || token?.expiredAt?.isSameOrBefore(moment()) == true) {
        // refresh token if expired / not exists
        token = await this._refreshToken({ credential: credential })
      }
      return token
    } finally {
      release()
    }
  }

  async refreshTokenWithLock({ credential }: { credential: any }): Promise<Token> {
    const release = await this._tokenMapLock.acquire();
    try {
      return await this._refreshToken({ credential: credential })
    } finally {
      release()
    }
  }

  async _refreshToken({ credential }: { credential: any }): Promise<Token> {
    const token = await this._exchangeTokenFunc({ credential: credential })
    this._tokenMap[credential.id] = token
    return token
  }
}