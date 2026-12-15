import { createHash, randomBytes } from 'node:crypto'

import { RefreshTokenGenerator } from '@domain/user/application/services/refresh-token-generator'

const TOKEN_BYTES = 32

export class CryptoRefreshTokenGenerator extends RefreshTokenGenerator {
  generate(): string {
    return randomBytes(TOKEN_BYTES).toString('base64url')
  }

  hash(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}
