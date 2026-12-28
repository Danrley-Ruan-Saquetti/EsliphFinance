import { describe, expect, it } from 'vitest'

import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { MAX_INSTALLMENTS_PER_REQUEST, recurrenceSchema } from '@infra/http/schemas/recurrence-schema'

function messagesFor(value: unknown): string[] {
  return recurrenceSchema.safeParse(value).error?.issues.map(issue => issue.message) ?? []
}

describe('recurrenceSchema', () => {
  it.each([2, MAX_INSTALLMENTS_PER_REQUEST])('deve aceitar %i parcelas (RN-0060, RN-0064)', installmentCount => {
    const recurrence = recurrenceSchema.parse({ type: 'installments', installmentCount })

    expect(recurrence).toEqual({ type: RecurrenceType.Installments, installmentCount })
  })

  it('deve recusar uma parcela só (RN-0064)', () => {
    expect(messagesFor({ type: 'installments', installmentCount: 1 })).toEqual(['A quantidade de parcelas deve ser no mínimo 2'])
  })

  it('deve recusar mais parcelas que o teto técnico da requisição', () => {
    expect(messagesFor({ type: 'installments', installmentCount: MAX_INSTALLMENTS_PER_REQUEST + 1 })).toEqual(['A quantidade de parcelas deve ser no máximo 480'])
  })

  it.each([undefined, 2.5, '3'])('deve recusar a quantidade de parcelas %s (RN-0064)', installmentCount => {
    expect(messagesFor({ type: 'installments', installmentCount })).toEqual(['A quantidade de parcelas deve ser um número inteiro'])
  })

  it.each(['weekly', undefined])('deve recusar o tipo de repetição %s (RN-0060)', type => {
    expect(messagesFor({ type, installmentCount: 3 })).toEqual(['O tipo da repetição deve ser "installments"'])
  })

  it('deve recusar a repetição que não é um objeto', () => {
    expect(messagesFor('installments')).toEqual(['A repetição deve informar o tipo e a quantidade de parcelas'])
  })
})
