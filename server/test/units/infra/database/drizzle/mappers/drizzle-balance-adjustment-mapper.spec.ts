import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { DrizzleBalanceAdjustmentMapper } from '@infra/database/drizzle/mappers/drizzle-balance-adjustment-mapper'
import { makeBalanceAdjustment } from '@tests/factories/make-balance-adjustment'

const ADJUSTMENT_ID = '5e2a1c3b-4d6f-4a70-9b8c-0d1e2f3a4b5c'
const OWNER_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const ACCOUNT_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'
const CREATED_AT = new Date('2026-12-12T12:00:00Z')

describe('DrizzleBalanceAdjustmentMapper', () => {
  it('deve converter o registro em entidade', () => {
    const record = {
      id: ADJUSTMENT_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      amount: -2500,
      date: '2026-12-12',
      createdAt: CREATED_AT,
    }

    const balanceAdjustment = DrizzleBalanceAdjustmentMapper.toDomain(record)

    expect(balanceAdjustment.id.toString()).toBe(ADJUSTMENT_ID)
    expect(balanceAdjustment.ownerId.toString()).toBe(OWNER_ID)
    expect(balanceAdjustment.accountId.toString()).toBe(ACCOUNT_ID)
    expect(balanceAdjustment.amount.amountInCents).toBe(-2500)
    expect(balanceAdjustment.date.toString()).toBe('2026-12-12')
    expect(balanceAdjustment.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter a entidade em registro', () => {
    const balanceAdjustment = makeBalanceAdjustment(
      {
        ownerId: new UniqueEntityID(OWNER_ID),
        accountId: new UniqueEntityID(ACCOUNT_ID),
        amount: Money.fromCents(-2500),
        date: LocalDate.parse('2026-12-12'),
        createdAt: CREATED_AT,
      },
      new UniqueEntityID(ADJUSTMENT_ID),
    )

    const record = DrizzleBalanceAdjustmentMapper.toPersistence(balanceAdjustment)

    expect(record).toEqual({
      id: ADJUSTMENT_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      amount: -2500,
      date: '2026-12-12',
      createdAt: CREATED_AT,
    })
  })
})
