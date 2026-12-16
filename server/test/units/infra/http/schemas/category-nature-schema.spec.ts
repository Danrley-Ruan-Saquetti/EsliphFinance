import { describe, expect, it } from 'vitest'

import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { categoryNatureSchema } from '@infra/http/schemas/category-nature-schema'

describe('categoryNatureSchema', () => {
  it('deve aceitar as naturezas "Receita", "Despesa" e "Ambas" (RN-0030)', () => {
    const natures = ['income', 'expense', 'both'].map(value => categoryNatureSchema.parse(value))

    expect(natures).toEqual([CategoryNature.Income, CategoryNature.Expense, CategoryNature.Both])
  })

  it('deve recusar a natureza fora das três admitidas (RN-0030)', () => {
    const result = categoryNatureSchema.safeParse('transfer')

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0].message).toBe('A natureza deve ser "income", "expense" ou "both"')
    }
  })
})
