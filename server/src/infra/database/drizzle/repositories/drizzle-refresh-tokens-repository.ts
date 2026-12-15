import { Injectable } from '@nestjs/common'
import { eq } from 'drizzle-orm'

import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'
import { DrizzleService } from '@infra/database/drizzle/drizzle.service'
import { DrizzleRefreshTokenMapper } from '@infra/database/drizzle/mappers/drizzle-refresh-token-mapper'
import { refreshTokens } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleRefreshTokensRepository extends RefreshTokensRepository {
  constructor(private readonly drizzle: DrizzleService) {
    super()
  }

  async create(refreshToken: RefreshToken): Promise<void> {
    await this.drizzle.db.insert(refreshTokens).values(DrizzleRefreshTokenMapper.toPersistence(refreshToken))
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const [record] = await this.drizzle.db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash))

    return record ? DrizzleRefreshTokenMapper.toDomain(record) : null
  }

  async delete(refreshToken: RefreshToken): Promise<void> {
    await this.drizzle.db.delete(refreshTokens).where(eq(refreshTokens.id, refreshToken.id.toString()))
  }

  async consume(tokenHash: string): Promise<RefreshToken | null> {
    const [record] = await this.drizzle.db.delete(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash)).returning()

    return record ? DrizzleRefreshTokenMapper.toDomain(record) : null
  }
}
