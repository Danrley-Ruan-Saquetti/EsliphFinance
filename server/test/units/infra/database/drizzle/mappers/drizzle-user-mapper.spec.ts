import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { TimeZone } from '@core/value-objects/time-zone'
import { DrizzleUserMapper } from '@infra/database/drizzle/mappers/drizzle-user-mapper'
import { makeUser } from '@tests/factories/make-user'

const USER_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('DrizzleUserMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = {
      id: USER_ID,
      name: 'Ana',
      email: 'ana@example.com',
      passwordHash: 'hash',
      timeZone: 'UTC',
      createPastTransactionsAsPlanned: true,
      createdAt: CREATED_AT,
      deletedAt: null,
    }

    const user = DrizzleUserMapper.toDomain(record)

    expect(user.id.toString()).toBe(USER_ID)
    expect(user.timeZone.id).toBe('UTC')
    expect(user.createPastTransactionsAsPlanned).toBe(true)
    expect(user.createdAt).toEqual(CREATED_AT)
    expect(user.deletedAt).toBeUndefined()
  })

  it('deve converter a data de exclusão do registro', () => {
    const deletedAt = new Date('2026-12-02T12:00:00Z')
    const record = { id: USER_ID, name: 'Ana', email: 'ana@example.com', passwordHash: 'hash', timeZone: 'UTC', createPastTransactionsAsPlanned: false, createdAt: CREATED_AT, deletedAt }

    const user = DrizzleUserMapper.toDomain(record)

    expect(user.isDeleted()).toBe(true)
    expect(user.deletedAt).toEqual(deletedAt)
  })

  it('deve converter a entidade em registro, com exclusão nula quando ausente', () => {
    const user = makeUser({ timeZone: TimeZone.create('UTC'), createdAt: CREATED_AT }, new UniqueEntityID(USER_ID))

    const record = DrizzleUserMapper.toPersistence(user)

    expect(record).toEqual({
      id: USER_ID,
      name: user.name,
      email: user.email,
      passwordHash: user.passwordHash,
      timeZone: 'UTC',
      createPastTransactionsAsPlanned: false,
      createdAt: CREATED_AT,
      deletedAt: null,
    })
  })

  it('deve converter a data de exclusão da entidade', () => {
    const deletedAt = new Date('2026-12-02T12:00:00Z')
    const user = makeUser({ deletedAt })

    const record = DrizzleUserMapper.toPersistence(user)

    expect(record.deletedAt).toEqual(deletedAt)
  })
})
