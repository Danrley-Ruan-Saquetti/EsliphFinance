import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { DrizzleDebitCardMapper } from '@infra/database/drizzle/mappers/drizzle-debit-card-mapper'
import { makeDebitCard } from '@tests/factories/make-debit-card'

const DEBIT_CARD_ID = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b'
const OWNER_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const ACCOUNT_ID = '7c9e2d1a-3b4f-4e5d-8a6b-9c0d1e2f3a4b'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')
const ARCHIVED_AT = new Date('2026-12-28T12:00:00Z')

describe('DrizzleDebitCardMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = { id: DEBIT_CARD_ID, ownerId: OWNER_ID, accountId: ACCOUNT_ID, name: 'Débito Nubank', archivedAt: null, createdAt: CREATED_AT }

    const debitCard = DrizzleDebitCardMapper.toDomain(record)

    expect(debitCard.id.toString()).toBe(DEBIT_CARD_ID)
    expect(debitCard.ownerId.toString()).toBe(OWNER_ID)
    expect(debitCard.accountId.toString()).toBe(ACCOUNT_ID)
    expect(debitCard.name).toBe('Débito Nubank')
    expect(debitCard.createdAt).toEqual(CREATED_AT)
    expect(debitCard.archivedAt).toBeUndefined()
  })

  it('deve converter o registro arquivado em entidade arquivada (RN-0104)', () => {
    const record = { id: DEBIT_CARD_ID, ownerId: OWNER_ID, accountId: ACCOUNT_ID, name: 'Débito Nubank', archivedAt: ARCHIVED_AT, createdAt: CREATED_AT }

    const debitCard = DrizzleDebitCardMapper.toDomain(record)

    expect(debitCard.archivedAt).toEqual(ARCHIVED_AT)
  })

  it('deve converter a entidade em registro', () => {
    const debitCard = makeDebitCard(
      { ownerId: new UniqueEntityID(OWNER_ID), accountId: new UniqueEntityID(ACCOUNT_ID), name: 'Débito Nubank', createdAt: CREATED_AT },
      new UniqueEntityID(DEBIT_CARD_ID),
    )

    const record = DrizzleDebitCardMapper.toPersistence(debitCard)

    expect(record).toEqual({ id: DEBIT_CARD_ID, ownerId: OWNER_ID, accountId: ACCOUNT_ID, name: 'Débito Nubank', archivedAt: null, createdAt: CREATED_AT })
  })

  it('deve converter a entidade arquivada em registro com o instante do arquivamento (RN-0104)', () => {
    const debitCard = makeDebitCard({ archivedAt: ARCHIVED_AT })

    const record = DrizzleDebitCardMapper.toPersistence(debitCard)

    expect(record.archivedAt).toEqual(ARCHIVED_AT)
  })
})
