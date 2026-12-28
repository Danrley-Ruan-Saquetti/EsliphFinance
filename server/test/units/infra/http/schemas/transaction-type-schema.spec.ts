import { describe, expect, it } from 'vitest'

import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { incomeOrExpenseTypeSchema, transactionTypeSchema } from '@infra/http/schemas/transaction-type-schema'

describe('incomeOrExpenseTypeSchema', () => {
  it('deve aceitar os tipos "Receita" e "Despesa" (RN-0039)', () => {
    const types = ['income', 'expense'].map(value => incomeOrExpenseTypeSchema.parse(value))

    expect(types).toEqual([TransactionType.Income, TransactionType.Expense])
  })

  it.each(['transfer', 'refund'])('deve recusar o tipo "%s" (RN-0039)', value => {
    const result = incomeOrExpenseTypeSchema.safeParse(value)

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('O tipo deve ser "income" ou "expense"')
    }
  })
})

describe('transactionTypeSchema', () => {
  it('deve aceitar os tipos "Receita", "Despesa" e "Transferência" (RN-0039)', () => {
    const types = ['income', 'expense', 'transfer'].map(value => transactionTypeSchema.parse(value))

    expect(types).toEqual([TransactionType.Income, TransactionType.Expense, TransactionType.Transfer])
  })

  it('deve recusar o tipo fora dos três (RN-0039)', () => {
    const result = transactionTypeSchema.safeParse('refund')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('O tipo deve ser "income", "expense" ou "transfer"')
    }
  })
})
