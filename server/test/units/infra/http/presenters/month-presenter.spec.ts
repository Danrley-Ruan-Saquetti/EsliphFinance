import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'

describe('MonthPresenter', () => {
  it('deve expor só o ano e o mês da data', () => {
    expect(MonthPresenter.toHTTP(LocalDate.parse('2026-03-31'))).toBe('2026-03')
  })
})
