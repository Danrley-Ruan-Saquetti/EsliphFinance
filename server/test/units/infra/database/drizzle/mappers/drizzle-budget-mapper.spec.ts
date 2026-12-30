import { describe, expect, it } from 'vitest'

import { DrizzleBudgetMapper } from '@infra/database/drizzle/mappers/drizzle-budget-mapper'

const RECORD = {
  id: '5e2a1c3b-4d6f-4a70-9b8c-0d1e2f3a4b5c',
  ownerId: '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f',
  categoryId: '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d',
  startMonth: '2026-03-01',
  limitAmount: 80000,
  createdAt: new Date('2026-12-12T12:00:00Z'),
}

const LIMIT_RECORDS = [
  { budgetId: RECORD.id, month: '2026-05-01', scope: 'from_month' as const, amount: 90000 },
  { budgetId: RECORD.id, month: '2026-12-01', scope: 'only_month' as const, amount: 120000 },
]

describe('DrizzleBudgetMapper', () => {
  it('deve converter o registro em entidade', () => {
    const budget = DrizzleBudgetMapper.toDomain(RECORD)

    expect(budget.id.toString()).toBe(RECORD.id)
    expect(budget.ownerId.toString()).toBe(RECORD.ownerId)
    expect(budget.categoryId.toString()).toBe(RECORD.categoryId)
    expect(budget.startMonth.toString()).toBe('2026-03-01')
    expect(budget.initialLimitAmount.amountInCents).toBe(80000)
    expect(budget.createdAt).toEqual(RECORD.createdAt)
  })

  it('deve converter a entidade em registro', () => {
    expect(DrizzleBudgetMapper.toPersistence(DrizzleBudgetMapper.toDomain(RECORD))).toEqual(RECORD)
  })

  it('deve separar os valores limite gerais dos de um mês específico (RN-0121, RN-0122)', () => {
    const budget = DrizzleBudgetMapper.toDomain(RECORD, LIMIT_RECORDS)

    expect(budget.limitChanges.map(({ month, amount }) => [month.toString(), amount.amountInCents])).toEqual([['2026-05-01', 90000]])
    expect(budget.specificLimits.map(({ month, amount }) => [month.toString(), amount.amountInCents])).toEqual([['2026-12-01', 120000]])
  })

  it('deve converter os valores limite em registros', () => {
    expect(DrizzleBudgetMapper.toLimitsPersistence(DrizzleBudgetMapper.toDomain(RECORD, LIMIT_RECORDS))).toEqual(LIMIT_RECORDS)
    expect(DrizzleBudgetMapper.toLimitsPersistence(DrizzleBudgetMapper.toDomain(RECORD))).toEqual([])
  })
})
