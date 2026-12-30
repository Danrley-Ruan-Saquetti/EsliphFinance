import { describe, expect, it } from 'vitest'

import { settleTransactionBodySchema } from '@infra/http/schemas/settle-transaction-schema'

describe('settleTransactionBodySchema', () => {
  it('deve converter a data informada em LocalDate (RN-0088)', () => {
    expect(settleTransactionBodySchema.parse({ date: '2026-12-10' }).date?.toString()).toBe('2026-12-10')
  })

  it('deve aceitar o corpo omitido, sem data', () => {
    expect(settleTransactionBodySchema.parse(undefined)).toEqual({})
  })

  it('deve recusar a data que não existe', () => {
    expect(settleTransactionBodySchema.safeParse({ date: '2026-02-30' }).success).toBe(false)
  })
})
