import { describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { TimeZone } from '@core/value-objects/time-zone'

describe('TimeZone', () => {
  it('deve criar o fuso a partir de um identificador IANA (RN-0001)', () => {
    const sut = TimeZone.create('America/Sao_Paulo')

    expect(sut.id).toBe('America/Sao_Paulo')
    expect(sut.toString()).toBe('America/Sao_Paulo')
  })

  it('deve aceitar o fuso UTC', () => {
    expect(TimeZone.create('UTC').id).toBe('UTC')
  })

  it('deve normalizar a caixa do identificador', () => {
    expect(TimeZone.create('america/sao_paulo').id).toBe('America/Sao_Paulo')
  })

  it('deve recusar um identificador que não existe na base IANA (RN-0001)', () => {
    expect(() => TimeZone.create('Mars/Olympus')).toThrow(InvariantError)
    expect(TimeZone.isValid('Mars/Olympus')).toBe(false)
  })

  it('deve recusar um deslocamento fixo, que não é identificador IANA', () => {
    expect(() => TimeZone.create('+03:00')).toThrow(InvariantError)
    expect(() => TimeZone.create('-03:00')).toThrow(InvariantError)
  })

  it('deve recusar o identificador vazio', () => {
    expect(() => TimeZone.create('')).toThrow(InvariantError)
  })

  it('deve informar se o identificador é válido', () => {
    expect(TimeZone.isValid('Europe/Lisbon')).toBe(true)
    expect(TimeZone.isValid('Brasil')).toBe(false)
  })

  it('deve considerar iguais dois fusos com o mesmo identificador', () => {
    const sut = TimeZone.create('America/Sao_Paulo')

    expect(sut.equals(TimeZone.create('America/Sao_Paulo'))).toBe(true)
    expect(sut.equals(TimeZone.create('UTC'))).toBe(false)
  })

  it('deve devolver a data do fuso para um instante em que o dia diverge do UTC (RN-0129)', () => {
    const instant = new Date('2026-12-04T01:30:00Z')

    expect(TimeZone.create('America/Sao_Paulo').localDateAt(instant).toString()).toBe('2026-12-03')
    expect(TimeZone.create('UTC').localDateAt(instant).toString()).toBe('2026-12-04')
  })

  it('deve virar o dia exatamente à meia-noite do fuso (RN-0129)', () => {
    const sut = TimeZone.create('America/Sao_Paulo')

    expect(sut.localDateAt(new Date('2026-12-04T02:59:59.999Z')).toString()).toBe('2026-12-03')
    expect(sut.localDateAt(new Date('2026-12-04T03:00:00Z')).toString()).toBe('2026-12-04')
  })

  it('deve devolver o dia seguinte em fuso adiantado em relação ao UTC (RN-0129)', () => {
    const instant = new Date('2026-01-31T22:00:00Z')

    expect(TimeZone.create('Asia/Tokyo').localDateAt(instant).toString()).toBe('2026-02-01')
  })
})
