import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { CategoryNature } from '@domain/category/enterprise/entities/category-nature'
import { Transaction, TransactionEditableProps, TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'

const today = LocalDate.parse('2026-12-17')

type TypeFields = Pick<TransactionProps, 'type' | 'categoryId' | 'destinationAccountId'>

const expenseFields: TypeFields = { type: TransactionType.Expense, categoryId: new UniqueEntityID('category-1'), destinationAccountId: null }
const transferFields: TypeFields = { type: TransactionType.Transfer, categoryId: null, destinationAccountId: new UniqueEntityID('account-2') }

const fieldsByType: Record<TransactionType, TypeFields> = {
  [TransactionType.Income]: { ...expenseFields, type: TransactionType.Income },
  [TransactionType.Expense]: expenseFields,
  [TransactionType.Transfer]: transferFields,
}

function createTransaction(override: Partial<Parameters<typeof Transaction.create>[0]> = {}): Transaction {
  return Transaction.create({
    ownerId: new UniqueEntityID('owner-a'),
    accountId: new UniqueEntityID('account-1'),
    destinationAccountId: null,
    categoryId: new UniqueEntityID('category-1'),
    debitCardId: null,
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
    expect(() => createTransaction({ type: TransactionType.Transfer, destinationAccountId: new UniqueEntityID('account-2') })).toThrow(InvariantError)
  })

  it('deve aceitar o cartão de débito na despesa (RN-0102)', () => {
    const transaction = createTransaction({ debitCardId: new UniqueEntityID('debit-card-1') })

    expect(transaction.debitCardId?.toString()).toBe('debit-card-1')
  })

  it('deve lançar InvariantError quando a receita tem cartão de débito (RN-0102)', () => {
    expect(() => createTransaction({ type: TransactionType.Income, debitCardId: new UniqueEntityID('debit-card-1') })).toThrow(InvariantError)
  })

  it('deve lançar InvariantError quando a transferência tem cartão de débito (RN-0102)', () => {
    expect(() => createTransaction({ ...transferFields, debitCardId: new UniqueEntityID('debit-card-1') })).toThrow(InvariantError)
  })

  it('deve criar a transferência com a conta de origem e a conta de destino, sem categoria (RN-0043, RN-0044)', () => {
    const transaction = createTransaction(transferFields)

    expect(transaction.type).toBe(TransactionType.Transfer)
    expect(transaction.accountId.toString()).toBe('account-1')
    expect(transaction.destinationAccountId?.toString()).toBe('account-2')
    expect(transaction.categoryId).toBeNull()
  })

  it('deve lançar InvariantError quando a transferência não tem conta de destino (RN-0044)', () => {
    expect(() => createTransaction({ ...transferFields, destinationAccountId: null })).toThrow(InvariantError)
  })

  it.each([TransactionType.Income, TransactionType.Expense])(
    'deve lançar InvariantError quando a transação do tipo "%s" tem conta de destino (RN-0044)',
    type => {
      expect(() => createTransaction({ type, destinationAccountId: new UniqueEntityID('account-2') })).toThrow(InvariantError)
    },
  )

  it('deve lançar InvariantError quando a conta de destino é a conta de origem (RN-0046)', () => {
    expect(() => createTransaction({ ...transferFields, destinationAccountId: new UniqueEntityID('account-1') })).toThrow(InvariantError)
  })

  it('deve responder se pertence ao usuário (RN-0010)', () => {
    const transaction = createTransaction()

    expect(transaction.isOwnedBy('owner-a')).toBe(true)
    expect(transaction.isOwnedBy('owner-b')).toBe(false)
  })

  it('deve envolver a conta de origem e a de destino, e nenhuma outra (RN-0044)', () => {
    const transfer = createTransaction(transferFields)

    expect(transfer.involvesAccount('account-1')).toBe(true)
    expect(transfer.involvesAccount('account-2')).toBe(true)
    expect(transfer.involvesAccount('account-3')).toBe(false)
  })

  describe('edit', () => {
    function editableProps(transaction: Transaction): TransactionEditableProps {
      return {
        accountId: transaction.accountId,
        destinationAccountId: transaction.destinationAccountId,
        categoryId: transaction.categoryId,
        debitCardId: transaction.debitCardId,
        type: transaction.type,
        amount: transaction.amount,
        description: transaction.description,
        date: transaction.date,
      }
    }

    it('deve alterar a conta, a categoria, o tipo, o valor, a descrição e a data (RN-0040)', () => {
      const transaction = createTransaction()

      transaction.edit({
        accountId: new UniqueEntityID('account-2'),
        destinationAccountId: null,
        categoryId: new UniqueEntityID('category-2'),
        debitCardId: null,
        type: TransactionType.Income,
        amount: Money.fromCents(100),
        description: null,
        date: LocalDate.parse('2026-12-01'),
      })

      expect(transaction.accountId.toString()).toBe('account-2')
      expect(transaction.categoryId?.toString()).toBe('category-2')
      expect(transaction.type).toBe(TransactionType.Income)
      expect(transaction.amount.amountInCents).toBe(100)
      expect(transaction.description).toBeNull()
      expect(transaction.date.toString()).toBe('2026-12-01')
    })

    it('deve manter o dono, a situação, a origem e a data de criação (RN-0156)', () => {
      const transaction = createTransaction({ origin: TransactionOrigin.Assistant })
      const createdAt = transaction.createdAt

      transaction.edit({ ...editableProps(transaction), type: TransactionType.Income })

      expect(transaction.ownerId.toString()).toBe('owner-a')
      expect(transaction.status).toBe(TransactionStatus.Settled)
      expect(transaction.origin).toBe(TransactionOrigin.Assistant)
      expect(transaction.createdAt).toBe(createdAt)
    })

    it.each([
      ['zero', 0],
      ['negativo', -1],
    ])('deve lançar InvariantError sem alterar a transação quando o valor é %s (RN-0041)', (_, amountInCents) => {
      const transaction = createTransaction()

      expect(() => transaction.edit({ ...editableProps(transaction), amount: Money.fromCents(amountInCents) })).toThrow(InvariantError)
      expect(transaction.amount.amountInCents).toBe(4590)
    })

    it('deve lançar InvariantError quando a descrição informada é vazia', () => {
      const transaction = createTransaction()

      expect(() => transaction.edit({ ...editableProps(transaction), description: ' ' })).toThrow(InvariantError)
    })

    it('deve vincular o cartão de débito à despesa (RN-0102)', () => {
      const transaction = createTransaction()

      transaction.edit({ ...editableProps(transaction), debitCardId: new UniqueEntityID('debit-card-1') })

      expect(transaction.debitCardId?.toString()).toBe('debit-card-1')
    })

    it('deve lançar InvariantError sem alterar a transação quando a despesa com cartão de débito vira receita (RN-0102)', () => {
      const transaction = createTransaction({ debitCardId: new UniqueEntityID('debit-card-1') })

      expect(() => transaction.edit({ ...editableProps(transaction), type: TransactionType.Income })).toThrow(InvariantError)
      expect(transaction.type).toBe(TransactionType.Expense)
    })

    it('deve lançar InvariantError quando a receita ou a despesa fica sem categoria (RN-0042)', () => {
      const transaction = createTransaction()

      expect(() => transaction.edit({ ...editableProps(transaction), categoryId: null })).toThrow(InvariantError)
    })

    it.each([
      ['para', expenseFields, transferFields],
      ['de', transferFields, expenseFields],
    ])('deve lançar InvariantError quando o tipo muda %s "Transferência" (RN-0089)', (_, from, to) => {
      const transaction = createTransaction(from)

      expect(() => transaction.edit({ ...editableProps(transaction), ...to })).toThrow(InvariantError)
      expect(transaction.type).toBe(from.type)
    })

    it('deve trocar a conta de destino da transferência (RN-0044)', () => {
      const transaction = createTransaction(transferFields)

      transaction.edit({ ...editableProps(transaction), destinationAccountId: new UniqueEntityID('account-3') })

      expect(transaction.destinationAccountId?.toString()).toBe('account-3')
    })

    it('deve lançar InvariantError sem alterar a transferência quando a conta de destino passa a ser a de origem (RN-0046)', () => {
      const transaction = createTransaction(transferFields)

      expect(() => transaction.edit({ ...editableProps(transaction), destinationAccountId: new UniqueEntityID('account-1') })).toThrow(InvariantError)
      expect(transaction.destinationAccountId?.toString()).toBe('account-2')
    })
  })

  describe('settle', () => {
    it('deve passar a transação "Prevista" a "Efetivada" com a data informada (RN-0086, RN-0088)', () => {
      const transaction = createTransaction({ status: TransactionStatus.Planned })

      transaction.settle(LocalDate.parse('2026-12-12'))

      expect(transaction.status).toBe(TransactionStatus.Settled)
      expect(transaction.date.toString()).toBe('2026-12-12')
    })

    it('deve lançar InvariantError quando a transação já está "Efetivada" (RN-0086)', () => {
      const transaction = createTransaction({ status: TransactionStatus.Settled })

      expect(() => transaction.settle(LocalDate.parse('2026-12-12'))).toThrow(InvariantError)
      expect(transaction.date.toString()).toBe('2026-12-10')
    })
  })

  describe('revert', () => {
    it('deve passar a transação "Efetivada" a "Prevista", mantendo a data (RN-0087)', () => {
      const transaction = createTransaction({ status: TransactionStatus.Settled })

      transaction.revert()

      expect(transaction.status).toBe(TransactionStatus.Planned)
      expect(transaction.date.toString()).toBe('2026-12-10')
    })

    it('deve lançar InvariantError quando a transação já está "Prevista" (RN-0087)', () => {
      const transaction = createTransaction({ status: TransactionStatus.Planned })

      expect(() => transaction.revert()).toThrow(InvariantError)
    })
  })

  describe('signedAmountFor', () => {
    const origin = new UniqueEntityID('account-1')
    const destination = new UniqueEntityID('account-2')

    it('deve ser positivo na receita e negativo na despesa (RN-0041)', () => {
      const income = createTransaction({ type: TransactionType.Income })
      const expense = createTransaction()

      expect(income.signedAmountFor(origin).amountInCents).toBe(4590)
      expect(expense.signedAmountFor(origin).amountInCents).toBe(-4590)
    })

    it('deve debitar a origem e creditar o destino pelo mesmo valor na transferência (RN-0041, RN-0044)', () => {
      const transfer = createTransaction(transferFields)

      const debited = transfer.signedAmountFor(origin)
      const credited = transfer.signedAmountFor(destination)

      expect(debited.amountInCents).toBe(-4590)
      expect(credited.amountInCents).toBe(4590)
      expect(debited.add(credited).amountInCents).toBe(0)
    })
  })

  describe('canChangeTypeTo', () => {
    it.each([
      [TransactionType.Expense, TransactionType.Income, true],
      [TransactionType.Income, TransactionType.Expense, true],
      [TransactionType.Expense, TransactionType.Expense, true],
      [TransactionType.Transfer, TransactionType.Transfer, true],
      [TransactionType.Expense, TransactionType.Transfer, false],
      [TransactionType.Income, TransactionType.Transfer, false],
      [TransactionType.Transfer, TransactionType.Income, false],
      [TransactionType.Transfer, TransactionType.Expense, false],
    ])('deve responder se o tipo "%s" pode passar a "%s" (RN-0089)', (from, to, allowed) => {
      const transaction = createTransaction(fieldsByType[from])

      expect(transaction.canChangeTypeTo(to)).toBe(allowed)
    })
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

  describe('recurrenceId', () => {
    it('deve ser nulo na transação que não se repete (RN-0059)', () => {
      expect(createTransaction().recurrenceId).toBeNull()
    })

    it('deve vir da parcela na transação parcelada (RN-0064)', () => {
      const transaction = createTransaction({ installment: Installment.create({ recurrenceId: 'recurrence-1', number: 1, total: 3 }) })

      expect(transaction.recurrenceId?.toString()).toBe('recurrence-1')
    })

    it('deve se manter depois da edição, da reversão e da efetivação da transação marcada (RN-0059)', () => {
      const transaction = createTransaction({ recurrenceId: new UniqueEntityID('recurrence-1') })
      const { accountId, destinationAccountId, categoryId, debitCardId, type, description, date } = transaction

      transaction.edit({ accountId, destinationAccountId, categoryId, debitCardId, type, description, date, amount: Money.fromCents(100) })
      transaction.revert()
      transaction.settle(today)

      expect(transaction.recurrenceId?.toString()).toBe('recurrence-1')
      expect(transaction.installment).toBeNull()
    })
  })

  describe('tags', () => {
    it('deve criar a transação sem tags quando nenhuma é informada (RN-0037)', () => {
      const transaction = createTransaction()

      expect(transaction.tagIds).toEqual([])
    })

    it('deve guardar cada tag uma vez só na criação (RN-0037)', () => {
      const transaction = createTransaction({ tagIds: [new UniqueEntityID('tag-1'), new UniqueEntityID('tag-2'), new UniqueEntityID('tag-1')] })

      expect(transaction.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1', 'tag-2'])
    })

    it('deve aceitar tags na transferência (RN-0037)', () => {
      const transaction = createTransaction({ ...transferFields, tagIds: [new UniqueEntityID('tag-1')] })

      expect(transaction.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
    })

    it('deve substituir as tags, sem repetir a mesma tag (RN-0037)', () => {
      const transaction = createTransaction({ tagIds: [new UniqueEntityID('tag-1')] })

      transaction.replaceTags([new UniqueEntityID('tag-2'), new UniqueEntityID('tag-3'), new UniqueEntityID('tag-2')])

      expect(transaction.tagIds.map(tagId => tagId.toString())).toEqual(['tag-2', 'tag-3'])
    })

    it('deve remover só a tag informada e manter as demais (RN-0115)', () => {
      const transaction = createTransaction({ tagIds: [new UniqueEntityID('tag-1'), new UniqueEntityID('tag-2')] })

      transaction.removeTag(new UniqueEntityID('tag-1'))

      expect(transaction.tagIds.map(tagId => tagId.toString())).toEqual(['tag-2'])
    })

    it('não deve alterar as tags ao remover uma tag que a transação não possui (RN-0115)', () => {
      const transaction = createTransaction({ tagIds: [new UniqueEntityID('tag-1')] })

      transaction.removeTag(new UniqueEntityID('tag-2'))

      expect(transaction.tagIds.map(tagId => tagId.toString())).toEqual(['tag-1'])
    })
  })

  describe('isInSeriesFrom', () => {
    const occurrenceOn = (date: string) => createTransaction({ recurrenceId: new UniqueEntityID('recurrence-1'), occurrenceDate: LocalDate.parse(date) })
    const installmentOf = (number: number) => createTransaction({ installment: Installment.create({ recurrenceId: 'recurrence-1', number, total: 3 }) })
    const marked = createTransaction({ recurrenceId: new UniqueEntityID('recurrence-1') })

    it('deve comparar as parcelas pelo número, e não pela data (RN-0064, RN-0066)', () => {
      expect(installmentOf(1).isInSeriesFrom(installmentOf(2))).toBe(false)
      expect(installmentOf(2).isInSeriesFrom(installmentOf(2))).toBe(true)
      expect(installmentOf(3).isInSeriesFrom(installmentOf(2))).toBe(true)
    })

    it('deve comparar as ocorrências pela data original (RN-0066)', () => {
      expect(occurrenceOn('2027-01-10').isInSeriesFrom(occurrenceOn('2027-02-10'))).toBe(false)
      expect(occurrenceOn('2027-02-10').isInSeriesFrom(occurrenceOn('2027-02-10'))).toBe(true)
      expect(occurrenceOn('2027-03-10').isInSeriesFrom(occurrenceOn('2027-02-10'))).toBe(true)
    })

    it('deve tratar a transação marcada como a primeira da série (RN-0059, RN-0066)', () => {
      expect(occurrenceOn('2027-01-10').isInSeriesFrom(marked)).toBe(true)
      expect(marked.isInSeriesFrom(marked)).toBe(true)
      expect(marked.isInSeriesFrom(occurrenceOn('2027-01-10'))).toBe(false)
    })
  })
})
