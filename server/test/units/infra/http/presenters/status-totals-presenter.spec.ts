import { describe, expect, it } from 'vitest'

import { Money } from '@core/value-objects/money'
import { StatusTotalsPresenter } from '@infra/http/presenters/status-totals-presenter'

describe('StatusTotalsPresenter', () => {
  it('deve expor o efetivado e o previsto em centavos (RNF-0004)', () => {
    const body = StatusTotalsPresenter.toHTTP({ settled: Money.fromCents(-6000), planned: Money.fromCents(1) })

    expect(body).toEqual({ settled: { amountInCents: -6000, formatted: '-60.00' }, planned: { amountInCents: 1, formatted: '0.01' } })
  })
})
