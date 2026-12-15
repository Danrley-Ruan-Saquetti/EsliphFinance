import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { RefreshToken, RefreshTokenProps } from '@domain/user/enterprise/entities/refresh-token'

export function makeRefreshToken(override: Partial<RefreshTokenProps> = {}, id?: UniqueEntityID): RefreshToken {
  return RefreshToken.create(
    { userId: new UniqueEntityID(), tokenHash: 'refresh-token-hashed', expiresAt: new Date('2027-01-01T00:00:00Z'), ...override },
    id,
  )
}
