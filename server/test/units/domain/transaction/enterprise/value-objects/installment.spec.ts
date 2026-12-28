import { describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'

describe('Installment', () => {
  it.each([1, 3])('deve aceitar a parcela %i de 3 (RN-0064)', number => {
    const installment = Installment.create({ recurrenceId: 'recurrence-1', number, total: 3 })

    expect(installment.recurrenceId).toBe('recurrence-1')
    expect(installment.number).toBe(number)
    expect(installment.total).toBe(3)
  })

  it.each([0, 4, 1.5])('deve recusar a parcela %d de 3 (RN-0064)', number => {
    expect(() => Installment.create({ recurrenceId: 'recurrence-1', number, total: 3 })).toThrow(InvariantError)
  })
})
