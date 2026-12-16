import { describe, expect, it } from 'vitest'

import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { accountGroupTypeSchema } from '@infra/http/schemas/account-group-type-schema'

describe('accountGroupTypeSchema', () => {
  it('deve aceitar os tipos "Padrão" e "Cartão de Crédito" (RN-0015)', () => {
    const types = [accountGroupTypeSchema.parse('default'), accountGroupTypeSchema.parse('credit_card')]

    expect(types).toEqual([AccountGroupType.Default, AccountGroupType.CreditCard])
  })

  it('deve recusar o tipo fora de "Padrão" e "Cartão de Crédito" (RN-0015)', () => {
    const result = accountGroupTypeSchema.safeParse('investment')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('O tipo deve ser "default" ou "credit_card"')
    }
  })
})
