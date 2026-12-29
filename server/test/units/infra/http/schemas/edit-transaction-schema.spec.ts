import { describe, expect, it } from 'vitest'

import { editTransactionBodySchema } from '@infra/http/schemas/edit-transaction-schema'

describe('editTransactionBodySchema', () => {
  it.each(['only_this', 'this_and_future', 'all'])('deve aceitar o escopo "%s" (RN-0066)', scope => {
    expect(editTransactionBodySchema.parse({ scope })).toEqual({ scope })
  })

  it('deve aceitar o corpo sem escopo (RN-0066)', () => {
    expect(editTransactionBodySchema.parse({ description: 'Almoço' })).toEqual({ description: 'Almoço' })
  })

  it('deve recusar o escopo desconhecido, com os valores aceitos na mensagem (RN-0066)', () => {
    const result = editTransactionBodySchema.safeParse({ scope: 'future' })

    expect(result.success).toBe(false)
    expect(result.error?.issues[0].message).toBe('O escopo da edição deve ser um destes: only_this, this_and_future, all')
  })
})
