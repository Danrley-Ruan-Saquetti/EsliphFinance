import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'

export class InMemoryRefreshTokensRepository extends RefreshTokensRepository {
  readonly items: RefreshToken[] = []

  create(refreshToken: RefreshToken): Promise<void> {
    this.items.push(refreshToken)

    return Promise.resolve()
  }

  findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    return Promise.resolve(this.items.find(refreshToken => refreshToken.tokenHash === tokenHash) ?? null)
  }
}
