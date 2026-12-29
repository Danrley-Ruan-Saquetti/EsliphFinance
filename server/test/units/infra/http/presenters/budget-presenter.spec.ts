import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BudgetPresenter } from '@infra/http/presenters/budget-presenter'
import { makeBudget } from '@tests/factories/make-budget'

describe('BudgetPresenter', () => {
  it('deve expor o orçamento sem o dono, com o valor limite em centavos e o mês sem o dia (RNF-0004, RN-0069, RN-0119)', () => {
    const budget = makeBudget(
      {
        categoryId: new UniqueEntityID('category-1'),
        startMonth: LocalDate.parse('2026-03-01'),
        limitAmount: Money.fromCents(80050),
        createdAt: new Date('2026-12-12T12:00:00Z'),
      },
      new UniqueEntityID('budget-1'),
    )

    expect(BudgetPresenter.toHTTP(budget)).toEqual({
      id: 'budget-1',
      categoryId: 'category-1',
      startMonth: '2026-03',
      limitAmount: { amountInCents: 80050, formatted: '800.50' },
      createdAt: '2026-12-12T12:00:00.000Z',
    })
  })
})
