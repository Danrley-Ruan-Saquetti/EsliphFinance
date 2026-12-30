import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CashFlowProjectionPresenter } from '@infra/http/presenters/cash-flow-projection-presenter'

describe('CashFlowProjectionPresenter', () => {
  it('deve expor o saldo consolidado e o saldo projetado de cada mês sem o dia (RN-0207, RNF-0004)', () => {
    const body = CashFlowProjectionPresenter.toHTTP({
      consolidatedBalance: Money.fromCents(5000),
      months: [{ month: LocalDate.parse('2026-12-01'), projectedBalance: Money.fromCents(-700) }],
    })

    expect(body).toEqual({
      consolidatedBalance: { amountInCents: 5000, formatted: '50.00' },
      months: [{ month: '2026-12', projectedBalance: { amountInCents: -700, formatted: '-7.00' } }],
    })
  })
})
