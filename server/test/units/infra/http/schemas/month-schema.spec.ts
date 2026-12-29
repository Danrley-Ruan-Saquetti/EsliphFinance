import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { monthSchema } from '@infra/http/schemas/month-schema'

describe('monthSchema', () => {
  it('deve converter AAAA-MM no primeiro dia do mês', () => {
    const month = monthSchema.parse('2026-12')

    expect(month).toBeInstanceOf(LocalDate)
    expect(month.toString()).toBe('2026-12-01')
  })

  it.each(['', '2026', '2026-1', '2026-00', '2026-13', '0000-01', '2026-12-04', '12-2026', 202612, ['2026-11', '2026-12']])(
    'deve rejeitar %j, que não é um mês no formato AAAA-MM',
    input => {
      const result = monthSchema.safeParse(input)

      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('O mês deve existir no calendário e estar no formato AAAA-MM')
      }
    },
  )
})
