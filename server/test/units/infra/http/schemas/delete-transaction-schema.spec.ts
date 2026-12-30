import { describe, expect, it } from 'vitest'

import { deleteTransactionQuerySchema } from '@infra/http/schemas/delete-transaction-schema'

describe('deleteTransactionQuerySchema', () => {
  it.each(['only_this', 'this_and_future', 'all'])('deve aceitar o escopo "%s" (RN-0066)', scope => {
    expect(deleteTransactionQuerySchema.parse({ scope })).toEqual({ scope })
  })

  it('deve aceitar a exclusão sem escopo (RN-0066)', () => {
    expect(deleteTransactionQuerySchema.parse({})).toEqual({})
  })

  it('deve recusar o escopo desconhecido, com os valores aceitos na mensagem (RN-0066)', () => {
    const result = deleteTransactionQuerySchema.safeParse({ scope: 'future' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('O escopo da exclusão deve ser um destes: only_this, this_and_future, all')
  })
})
