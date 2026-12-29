import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { MonthPresenter } from '@infra/http/presenters/month-presenter'

describe('MonthPresenter', () => {
  it('deve expor o mês em AAAA-MM, sem o dia', () => {
    expect(MonthPresenter.toHTTP(LocalDate.parse('2026-02-01'))).toBe('2026-02')
  })
})
