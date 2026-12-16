import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { DrizzleAccountGroupMapper } from '@infra/database/drizzle/mappers/drizzle-account-group-mapper'
import { makeAccountGroup } from '@tests/factories/make-account-group'

const ACCOUNT_GROUP_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const OWNER_ID = '5c1e2d3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('DrizzleAccountGroupMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = { id: ACCOUNT_GROUP_ID, ownerId: OWNER_ID, name: 'Cartões', type: 'credit_card' as const, createdAt: CREATED_AT }

    const accountGroup = DrizzleAccountGroupMapper.toDomain(record)

    expect(accountGroup.id.toString()).toBe(ACCOUNT_GROUP_ID)
    expect(accountGroup.ownerId.toString()).toBe(OWNER_ID)
    expect(accountGroup.name).toBe('Cartões')
    expect(accountGroup.type).toBe(AccountGroupType.CreditCard)
    expect(accountGroup.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter a entidade em registro', () => {
    const accountGroup = makeAccountGroup(
      { ownerId: new UniqueEntityID(OWNER_ID), name: 'Bancos', createdAt: CREATED_AT },
      new UniqueEntityID(ACCOUNT_GROUP_ID),
    )

    const record = DrizzleAccountGroupMapper.toPersistence(accountGroup)

    expect(record).toEqual({ id: ACCOUNT_GROUP_ID, ownerId: OWNER_ID, name: 'Bancos', type: 'default', createdAt: CREATED_AT })
  })
})
