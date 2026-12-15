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

  delete(refreshToken: RefreshToken): Promise<void> {
    this.removeWhere(item => item.equals(refreshToken))

    return Promise.resolve()
  }

  consume(tokenHash: string): Promise<RefreshToken | null> {
    return Promise.resolve(this.removeWhere(refreshToken => refreshToken.tokenHash === tokenHash))
  }

  private removeWhere(predicate: (refreshToken: RefreshToken) => boolean): RefreshToken | null {
    const index = this.items.findIndex(predicate)

    if (index === -1) {
      return null
    }

    const [removed] = this.items.splice(index, 1)

    return removed
  }
}
