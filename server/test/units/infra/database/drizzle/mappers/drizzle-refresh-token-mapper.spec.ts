import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { DrizzleRefreshTokenMapper } from '@infra/database/drizzle/mappers/drizzle-refresh-token-mapper'
import { makeRefreshToken } from '@tests/factories/make-refresh-token'

const TOKEN_ID = '1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f'
const USER_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const EXPIRES_AT = new Date('2027-01-14T12:00:00Z')
const CREATED_AT = new Date('2026-12-15T12:00:00Z')

describe('DrizzleRefreshTokenMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = { id: TOKEN_ID, userId: USER_ID, tokenHash: 'hash', expiresAt: EXPIRES_AT, createdAt: CREATED_AT }

    const refreshToken = DrizzleRefreshTokenMapper.toDomain(record)

    expect(refreshToken.id.toString()).toBe(TOKEN_ID)
    expect(refreshToken.userId.toString()).toBe(USER_ID)
    expect(refreshToken.tokenHash).toBe('hash')
    expect(refreshToken.expiresAt).toEqual(EXPIRES_AT)
    expect(refreshToken.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter a entidade em registro', () => {
    const refreshToken = makeRefreshToken(
      { userId: new UniqueEntityID(USER_ID), tokenHash: 'hash', expiresAt: EXPIRES_AT, createdAt: CREATED_AT },
      new UniqueEntityID(TOKEN_ID),
    )

    const record = DrizzleRefreshTokenMapper.toPersistence(refreshToken)

    expect(record).toEqual({ id: TOKEN_ID, userId: USER_ID, tokenHash: 'hash', expiresAt: EXPIRES_AT, createdAt: CREATED_AT })
  })
})
