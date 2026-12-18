import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

const today = LocalDate.parse('2026-12-17')

function createTransaction(override: Partial<Parameters<typeof Transaction.create>[0]> = {}): Transaction {
  return Transaction.create({
    ownerId: new UniqueEntityID('owner-a'),
    accountId: new UniqueEntityID('account-1'),
    categoryId: new UniqueEntityID('category-1'),
    type: TransactionType.Expense,
    amount: Money.fromCents(4590),
    description: 'Almoço',
    date: LocalDate.parse('2026-12-10'),
    status: TransactionStatus.Settled,
    origin: TransactionOrigin.Manual,
    ...override,
  })
}

describe('Transaction', () => {
  it('deve criar a transação com data, valor, descrição, conta, tipo, situação e origem (RN-0040)', () => {
    const transaction = createTransaction()

    expect(transaction.ownerId.toString()).toBe('owner-a')
    expect(transaction.accountId.toString()).toBe('account-1')
    expect(transaction.categoryId?.toString()).toBe('category-1')
    expect(transaction.type).toBe(TransactionType.Expense)
    expect(transaction.amount.amountInCents).toBe(4590)
    expect(transaction.description).toBe('Almoço')
    expect(transaction.date.toString()).toBe('2026-12-10')
    expect(transaction.status).toBe(TransactionStatus.Settled)
    expect(transaction.origin).toBe(TransactionOrigin.Manual)
    expect(transaction.createdAt).toBeInstanceOf(Date)
  })

  it('deve aceitar a transação sem descrição (RN-0040)', () => {
    const transaction = createTransaction({ description: null })

    expect(transaction.description).toBeNull()
  })

  it('deve lançar InvariantError quando a descrição informada é vazia', () => {
    expect(() => createTransaction({ description: '  ' })).toThrow(InvariantError)
  })

  it('deve aceitar o valor de um centavo (RN-0041)', () => {
    const transaction = createTransaction({ amount: Money.fromCents(1) })

    expect(transaction.amount.amountInCents).toBe(1)
  })

  it.each([
    ['zero', 0],
    ['negativo', -100],
  ])('deve lançar InvariantError quando o valor é %s (RN-0041)', (_, amountInCents) => {
    expect(() => createTransaction({ amount: Money.fromCents(amountInCents) })).toThrow(InvariantError)
  })

  it.each([TransactionType.Income, TransactionType.Expense])('deve lançar InvariantError quando a transação do tipo "%s" não tem categoria (RN-0042)', type => {
    expect(() => createTransaction({ type, categoryId: null })).toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando a transferência tem categoria (RN-0043)', () => {
    expect(() => createTransaction({ type: TransactionType.Transfer })).toThrow(InvariantError)
  })

  it('deve responder se pertence ao usuário (RN-0010)', () => {
    const transaction = createTransaction()

    expect(transaction.isOwnedBy('owner-a')).toBe(true)
    expect(transaction.isOwnedBy('owner-b')).toBe(false)
  })

  describe('isCategoryNatureCompatible', () => {
    it.each([
      [TransactionType.Income, CategoryNature.Income, true],
      [TransactionType.Income, CategoryNature.Both, true],
      [TransactionType.Income, CategoryNature.Expense, false],
      [TransactionType.Expense, CategoryNature.Expense, true],
      [TransactionType.Expense, CategoryNature.Both, true],
      [TransactionType.Expense, CategoryNature.Income, false],
    ])('deve responder se o tipo "%s" aceita a natureza "%s" (RN-0042)', (type, nature, compatible) => {
      expect(Transaction.isCategoryNatureCompatible(type, nature)).toBe(compatible)
    })
  })

  describe('statusOnCreation', () => {
    it('deve ser "Prevista", e nunca "Efetivada", quando a data é futura (RN-0049, RN-0131)', () => {
      expect(Transaction.statusOnCreation(LocalDate.parse('2026-12-18'), today, false)).toBe(TransactionStatus.Planned)
    })

    it.each([
      ['hoje', '2026-12-17'],
      ['passada', '2026-12-16'],
    ])('deve ser "Efetivada" quando a data é %s (RN-0049)', (_, date) => {
      expect(Transaction.statusOnCreation(LocalDate.parse(date), today, false)).toBe(TransactionStatus.Settled)
    })

    it.each([
      ['hoje', '2026-12-17'],
      ['passada', '2026-12-16'],
    ])('deve ser "Prevista" quando a data é %s e o usuário configurou criar como prevista (RN-0130)', (_, date) => {
      expect(Transaction.statusOnCreation(LocalDate.parse(date), today, true)).toBe(TransactionStatus.Planned)
    })
  })
})
