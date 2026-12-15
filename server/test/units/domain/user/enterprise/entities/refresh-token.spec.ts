import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { RefreshToken } from '@domain/user/enterprise/entities/refresh-token'

const EXPIRES_AT = new Date('2026-12-31T00:00:00Z')

describe('RefreshToken', () => {
  it('deve estar válido antes do vencimento (RN-0006)', () => {
    const refreshToken = RefreshToken.create({ userId: new UniqueEntityID(), tokenHash: 'hash', expiresAt: EXPIRES_AT })

    expect(refreshToken.isExpiredAt(new Date('2026-12-30T23:59:59Z'))).toBe(false)
  })

  it('deve estar vencido no instante do vencimento (RN-0006)', () => {
    const refreshToken = RefreshToken.create({ userId: new UniqueEntityID(), tokenHash: 'hash', expiresAt: EXPIRES_AT })

    expect(refreshToken.isExpiredAt(EXPIRES_AT)).toBe(true)
  })

  it('deve manter a data de criação informada', () => {
    const createdAt = new Date('2026-12-01T00:00:00Z')

    const refreshToken = RefreshToken.create({ userId: new UniqueEntityID(), tokenHash: 'hash', expiresAt: EXPIRES_AT, createdAt })

    expect(refreshToken.createdAt).toEqual(createdAt)
  })
})
