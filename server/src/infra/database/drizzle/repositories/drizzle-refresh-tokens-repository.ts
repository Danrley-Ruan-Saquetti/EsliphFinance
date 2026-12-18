import { Injectable } from '@nestjs/common'
import { TransactionHost } from '@nestjs-cls/transactional'
import { eq } from 'drizzle-orm'

import { RefreshTokensRepository } from '@domain/user/application/repositories/refresh-tokens-repository'
import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'
import { DrizzleTransactionalAdapter } from '@infra/database/drizzle/drizzle-transactional-adapter'
import { DrizzleRefreshTokenMapper } from '@infra/database/drizzle/mappers/drizzle-refresh-token-mapper'
import { refreshTokens } from '@infra/database/drizzle/schemas'

@Injectable()
export class DrizzleRefreshTokensRepository extends RefreshTokensRepository {
  constructor(private readonly txHost: TransactionHost<DrizzleTransactionalAdapter>) {
    super()
  }

  async create(refreshToken: RefreshToken): Promise<void> {
    await this.txHost.tx.insert(refreshTokens).values(DrizzleRefreshTokenMapper.toPersistence(refreshToken))
  }

  async findByTokenHash(tokenHash: string): Promise<RefreshToken | null> {
    const [record] = await this.txHost.tx.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash))

    return record ? DrizzleRefreshTokenMapper.toDomain(record) : null
  }

  async delete(refreshToken: RefreshToken): Promise<void> {
    await this.txHost.tx.delete(refreshTokens).where(eq(refreshTokens.id, refreshToken.id.toString()))
  }

  async consume(tokenHash: string): Promise<RefreshToken | null> {
    const [record] = await this.txHost.tx.delete(refreshTokens).where(eq(refreshTokens.tokenHash, tokenHash)).returning()

    return record ? DrizzleRefreshTokenMapper.toDomain(record) : null
  }
}
