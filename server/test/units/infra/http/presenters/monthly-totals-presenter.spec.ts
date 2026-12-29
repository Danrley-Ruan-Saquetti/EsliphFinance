import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { MonthlyTotalsPresenter } from '@infra/http/presenters/monthly-totals-presenter'

describe('MonthlyTotalsPresenter', () => {
  it('deve expor o mês sem o dia e cada total em centavos, separando o efetivado do previsto (RN-0142, RNF-0004)', () => {
    const body = MonthlyTotalsPresenter.toHTTP({
      month: LocalDate.parse('2026-12-01'),
      income: { settled: Money.fromCents(350000), planned: Money.fromCents(20000) },
      expenses: { settled: Money.fromCents(-6000), planned: Money.zero() },
    })

    expect(body).toEqual({
      month: '2026-12',
      income: { settled: { amountInCents: 350000, formatted: '3500.00' }, planned: { amountInCents: 20000, formatted: '200.00' } },
      expenses: { settled: { amountInCents: -6000, formatted: '-60.00' }, planned: { amountInCents: 0, formatted: '0.00' } },
    })
  })
})
