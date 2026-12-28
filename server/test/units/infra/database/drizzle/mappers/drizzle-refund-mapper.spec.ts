import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { DrizzleRefundMapper } from '@infra/database/drizzle/mappers/drizzle-refund-mapper'
import { makeRefund } from '@tests/factories/make-refund'

const REFUND_ID = '5e2a1c3b-4d6f-4a70-9b8c-0d1e2f3a4b5c'
const OWNER_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const TRANSACTION_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'
const CREATED_AT = new Date('2026-12-12T12:00:00Z')

describe('DrizzleRefundMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = {
      id: REFUND_ID,
      ownerId: OWNER_ID,
      transactionId: TRANSACTION_ID,
      amount: 6000,
      date: '2026-12-12',
      createdAt: CREATED_AT,
    }

    const refund = DrizzleRefundMapper.toDomain(record)

    expect(refund.id.toString()).toBe(REFUND_ID)
    expect(refund.ownerId.toString()).toBe(OWNER_ID)
    expect(refund.transactionId.toString()).toBe(TRANSACTION_ID)
    expect(refund.amount.amountInCents).toBe(6000)
    expect(refund.date.toString()).toBe('2026-12-12')
    expect(refund.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter a entidade em registro', () => {
    const refund = makeRefund(
      {
        ownerId: new UniqueEntityID(OWNER_ID),
        transactionId: new UniqueEntityID(TRANSACTION_ID),
        amount: Money.fromCents(6000),
        date: LocalDate.parse('2026-12-12'),
        createdAt: CREATED_AT,
      },
      new UniqueEntityID(REFUND_ID),
    )

    const record = DrizzleRefundMapper.toPersistence(refund)

    expect(record).toEqual({
      id: REFUND_ID,
      ownerId: OWNER_ID,
      transactionId: TRANSACTION_ID,
      amount: 6000,
      date: '2026-12-12',
      createdAt: CREATED_AT,
    })
  })
})
