import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { BudgetConsumptionPresenter } from '@infra/http/presenters/budget-consumption-presenter'
import { BudgetPresenter } from '@infra/http/presenters/budget-presenter'
import { makeBudget } from '@tests/factories/make-budget'

describe('BudgetConsumptionPresenter', () => {
  it('deve expor o mês e, em cada orçamento, o consumo em centavos ao lado do valor limite (RNF-0004, RN-0070)', () => {
    const month = LocalDate.parse('2026-06-01')
    const budget = makeBudget()

    expect(BudgetConsumptionPresenter.toHTTP({ month, budgets: [{ budget, month, consumedAmount: Money.fromCents(4590) }] })).toEqual({
      month: '2026-06',
      budgets: [{ ...BudgetPresenter.toHTTP({ budget, month }), consumedAmount: { amountInCents: 4590, formatted: '45.90' } }],
    })
  })
})
