import { describe, expect, it } from 'vitest'

import { TimeZone } from '@core/value-objects/time-zone'
import { timeZoneSchema } from '@infra/http/schemas/time-zone-schema'

describe('timeZoneSchema', () => {
  it('deve converter o identificador IANA no fuso horário (RN-0001)', () => {
    const timeZone = timeZoneSchema.parse('America/Sao_Paulo')

    expect(timeZone).toBeInstanceOf(TimeZone)
    expect(timeZone.id).toBe('America/Sao_Paulo')
  })

  it('deve rejeitar o identificador que não existe na base IANA (RN-0001)', () => {
    const result = timeZoneSchema.safeParse('Mars/Olympus')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('O fuso horário deve ser um identificador IANA válido')
    }
  })

  it('deve rejeitar a entrada que não é texto, com a mesma mensagem', () => {
    const result = timeZoneSchema.safeParse(-3)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('O fuso horário deve ser um identificador IANA válido')
    }
  })
})
