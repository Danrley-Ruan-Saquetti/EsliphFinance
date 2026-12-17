import { describe, expect, it } from 'vitest'

import { InvariantError } from '@core/errors/invariant-error'
import { Money } from '@core/value-objects/money'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'

const limit = Money.fromCents(100000)

describe('CreditCardTerms', () => {
  it('deve aceitar os dias 1 e 31 de fechamento e de vencimento (RN-0020)', () => {
    const terms = CreditCardTerms.create({ limit, closingDay: 1, dueDay: 31 })

    expect(terms.limit.amountInCents).toBe(100000)
    expect(terms.closingDay).toBe(1)
    expect(terms.dueDay).toBe(31)
  })

  it.each([0, 32, 1.5])('deve recusar o dia de fechamento %s (RN-0020)', closingDay => {
    expect(() => CreditCardTerms.create({ limit, closingDay, dueDay: 10 })).toThrow(InvariantError)
  })

  it.each([0, 32, 1.5])('deve recusar o dia de vencimento %s (RN-0020)', dueDay => {
    expect(() => CreditCardTerms.create({ limit, closingDay: 3, dueDay })).toThrow(InvariantError)
  })

  it.each([0, -1])('deve recusar o limite de %s centavos (RN-0183)', amountInCents => {
    expect(() => CreditCardTerms.create({ limit: Money.fromCents(amountInCents), closingDay: 3, dueDay: 10 })).toThrow(InvariantError)
  })

  it('deve aceitar o limite de 1 centavo (RN-0183)', () => {
    const terms = CreditCardTerms.create({ limit: Money.fromCents(1), closingDay: 3, dueDay: 10 })

    expect(terms.limit.amountInCents).toBe(1)
  })
})
