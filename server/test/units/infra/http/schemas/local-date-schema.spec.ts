import { describe, expect, it } from 'vitest'

import { LocalDate } from '@core/value-objects/local-date'
import { localDateSchema } from '@infra/http/schemas/local-date-schema'

describe('localDateSchema', () => {
  it('deve converter AAAA-MM-DD na data de calendário (RN-0128)', () => {
    const date = localDateSchema.parse('2026-12-04')

    expect(date).toBeInstanceOf(LocalDate)
    expect(date.toString()).toBe('2026-12-04')
  })

  it('deve rejeitar a entrada com horário (RN-0128)', () => {
    const result = localDateSchema.safeParse('2026-12-04T10:00:00Z')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('A data deve existir no calendário e estar no formato AAAA-MM-DD, sem horário')
    }
  })

  it('deve rejeitar a data que não existe no calendário (RN-0128)', () => {
    expect(localDateSchema.safeParse('2026-02-30').success).toBe(false)
  })

  it('deve rejeitar a entrada que não é texto, com a mesma mensagem', () => {
    const result = localDateSchema.safeParse(20261204)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('A data deve existir no calendário e estar no formato AAAA-MM-DD, sem horário')
    }
  })
})
