import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'
import { refreshTokens } from '@infra/database/drizzle/schemas'

export class DrizzleRefreshTokenMapper {
  static toDomain(record: typeof refreshTokens.$inferSelect): RefreshToken {
    return RefreshToken.create(
      {
        userId: new UniqueEntityID(record.userId),
        tokenHash: record.tokenHash,
        expiresAt: record.expiresAt,
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  static toPersistence(refreshToken: RefreshToken): typeof refreshTokens.$inferInsert {
    return {
      id: refreshToken.id.toString(),
      userId: refreshToken.userId.toString(),
      tokenHash: refreshToken.tokenHash,
      expiresAt: refreshToken.expiresAt,
      createdAt: refreshToken.createdAt,
    }
  }
}
