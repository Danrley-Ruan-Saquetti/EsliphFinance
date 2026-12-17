import { describe, expect, it } from 'vitest'

import { creditCardDaySchema, creditCardLimitSchema } from '@infra/http/schemas/credit-card-terms-schema'

describe('creditCardDaySchema', () => {
  it.each([1, 31])('deve aceitar o dia %s (RN-0020)', day => {
    expect(creditCardDaySchema.safeParse(day).success).toBe(true)
  })

  it.each([0, 32, 1.5, '3'])('deve recusar o dia %s (RN-0020)', day => {
    expect(creditCardDaySchema.safeParse(day).success).toBe(false)
  })
})

describe('creditCardLimitSchema', () => {
  it('deve converter o limite em centavos para Money (RNF-0004)', () => {
    const parsed = creditCardLimitSchema.parse(500000)

    expect(parsed.amountInCents).toBe(500000)
  })

  it.each([0, -100, 10.5])('deve recusar o limite %s (RN-0183, RNF-0004)', limit => {
    expect(creditCardLimitSchema.safeParse(limit).success).toBe(false)
  })
})
