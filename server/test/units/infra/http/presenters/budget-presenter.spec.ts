import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BudgetPresenter } from '@infra/http/presenters/budget-presenter'
import { makeBudget } from '@tests/factories/make-budget'

describe('BudgetPresenter', () => {
  it('deve expor o orçamento sem o dono, com o valor limite em centavos e o mês sem o dia (RNF-0004, RN-0069, RN-0119, RN-0122)', () => {
    const budget = makeBudget(
      {
        categoryId: new UniqueEntityID('category-1'),
        startMonth: LocalDate.parse('2026-03-01'),
        initialLimitAmount: Money.fromCents(80050),
        specificLimits: [{ month: LocalDate.parse('2026-12-01'), amount: Money.fromCents(120000) }],
        createdAt: new Date('2026-12-12T12:00:00Z'),
      },
      new UniqueEntityID('budget-1'),
    )

    expect(BudgetPresenter.toHTTP({ budget, month: LocalDate.parse('2026-04-01') })).toEqual({
      id: 'budget-1',
      categoryId: 'category-1',
      startMonth: '2026-03',
      limitMonth: '2026-04',
      limitAmount: { amountInCents: 80050, formatted: '800.50' },
      hasSpecificLimit: false,
      createdAt: '2026-12-12T12:00:00.000Z',
    })

    expect(BudgetPresenter.toHTTP({ budget, month: LocalDate.parse('2026-12-01') })).toMatchObject({
      limitMonth: '2026-12',
      limitAmount: { amountInCents: 120000 },
      hasSpecificLimit: true,
    })
  })
})
