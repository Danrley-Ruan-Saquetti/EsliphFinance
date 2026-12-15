import { afterEach, describe, expect, it, vi } from 'vitest'

import { TimeZone } from '@core/value-objects/time-zone'
import { SystemClock } from '@infra/clock/system-clock'

describe('SystemClock', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('deve devolver o instante atual da máquina', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-04T01:30:00Z'))
    const sut = new SystemClock()

    const instant = sut.now()

    expect(instant.toISOString()).toBe('2026-12-04T01:30:00.000Z')
  })

  it('deve derivar a data atual no fuso do usuário a partir do instante da máquina (RN-0129)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-04T01:30:00Z'))
    const sut = new SystemClock()

    const today = sut.today(TimeZone.create('America/Sao_Paulo'))

    expect(today.toString()).toBe('2026-12-03')
  })
})
