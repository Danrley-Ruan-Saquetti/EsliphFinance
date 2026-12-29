import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Money } from '@core/value-objects/money'
import { DrizzleAccountMapper } from '@infra/database/drizzle/mappers/drizzle-account-mapper'
import { makeAccount, makeCreditCardAccount } from '@tests/factories/make-account'

const ACCOUNT_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const OWNER_ID = '5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f'
const GROUP_ID = '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')

const baseRecord = {
  id: ACCOUNT_ID,
  ownerId: OWNER_ID,
  groupId: GROUP_ID,
  name: 'Nubank',
  icon: 'bank',
  color: '#8a05be',
  initialBalance: null,
  creditLimit: null,
  closingDay: null,
  dueDay: null,
  archivedAt: null,
  createdAt: CREATED_AT,
}

describe('DrizzleAccountMapper', () => {
  it('deve converter o registro da conta "Padrão" em entidade', () => {
    const account = DrizzleAccountMapper.toDomain({ ...baseRecord, initialBalance: 1500 })

    expect(account.id.toString()).toBe(ACCOUNT_ID)
    expect(account.ownerId.toString()).toBe(OWNER_ID)
    expect(account.groupId.toString()).toBe(GROUP_ID)
    expect(account.initialBalance?.amountInCents).toBe(1500)
    expect(account.creditCardTerms).toBeNull()
    expect(account.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter o registro da conta de cartão em entidade', () => {
    const account = DrizzleAccountMapper.toDomain({ ...baseRecord, creditLimit: 500000, closingDay: 3, dueDay: 10 })

    expect(account.initialBalance).toBeNull()
    expect(account.creditCardTerms?.limit.amountInCents).toBe(500000)
    expect(account.creditCardTerms?.closingDay).toBe(3)
    expect(account.creditCardTerms?.dueDay).toBe(10)
  })

  it('deve preservar o instante do arquivamento nos dois sentidos (RN-0025)', () => {
    const archivedAt = new Date('2026-12-28T12:00:00Z')

    const account = DrizzleAccountMapper.toDomain({ ...baseRecord, initialBalance: 0, archivedAt })
    const record = DrizzleAccountMapper.toPersistence(account)

    expect(account.archivedAt).toEqual(archivedAt)
    expect(record.archivedAt).toEqual(archivedAt)
  })

  it('deve lançar InvariantError para o registro com dados de cartão incompletos e sem saldo inicial', () => {
    expect(() => DrizzleAccountMapper.toDomain({ ...baseRecord, creditLimit: 500000, closingDay: 3 })).toThrow(InvariantError)
  })

  it('deve converter a conta "Padrão" em registro', () => {
    const account = makeAccount(
      {
        ownerId: new UniqueEntityID(OWNER_ID),
        groupId: new UniqueEntityID(GROUP_ID),
        name: 'Nubank',
        icon: 'bank',
        color: '#8a05be',
        initialBalance: Money.fromCents(1500),
        createdAt: CREATED_AT,
      },
      new UniqueEntityID(ACCOUNT_ID),
    )

    const record = DrizzleAccountMapper.toPersistence(account)

    expect(record).toEqual({ ...baseRecord, initialBalance: 1500 })
  })

  it('deve converter a conta de cartão em registro', () => {
    const account = makeCreditCardAccount(
      { ownerId: new UniqueEntityID(OWNER_ID), groupId: new UniqueEntityID(GROUP_ID), name: 'Nubank', createdAt: CREATED_AT },
      new UniqueEntityID(ACCOUNT_ID),
    )

    const record = DrizzleAccountMapper.toPersistence(account)

    expect(record).toEqual({ ...baseRecord, creditLimit: 500000, closingDay: 3, dueDay: 10 })
  })
})
