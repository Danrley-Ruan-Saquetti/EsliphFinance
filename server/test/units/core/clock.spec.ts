import { describe, expect, it } from 'vitest'

import { TimeZone } from '@core/value-objects/time-zone'
import { FakeClock } from '@tests/fakes/fake-clock'

describe('Clock', () => {
  it('deve devolver a data atual no fuso do usuário para o mesmo instante (RN-0129)', () => {
    const sut = new FakeClock(new Date('2026-12-04T01:30:00Z'))

    const saoPaulo = sut.today(TimeZone.create('America/Sao_Paulo'))
    const utc = sut.today(TimeZone.create('UTC'))

    expect(saoPaulo.toString()).toBe('2026-12-03')
    expect(utc.toString()).toBe('2026-12-04')
  })

  it('deve acompanhar o instante alterado no relógio fake', () => {
    const sut = new FakeClock(new Date('2026-12-04T01:30:00Z'))

    sut.setNow(new Date('2026-12-04T03:00:00Z'))

    expect(sut.today(TimeZone.create('America/Sao_Paulo')).toString()).toBe('2026-12-04')
  })

  it('deve proteger o instante do relógio fake contra mutação externa', () => {
    const instant = new Date('2026-12-04T01:30:00Z')
    const sut = new FakeClock(instant)

    instant.setUTCFullYear(2000)
    sut.now().setUTCFullYear(2001)

    expect(sut.now().toISOString()).toBe('2026-12-04T01:30:00.000Z')
  })
})
