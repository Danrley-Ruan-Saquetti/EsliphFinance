import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'
import { TransactionPresenter } from '@infra/http/presenters/transaction-presenter'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'

const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('TransactionPresenter', () => {
  it('deve expor a transação sem o dono, com o valor em centavos e a data sem horário (RNF-0004, RN-0128)', () => {
    const transaction = makeTransaction(
      {
        accountId: new UniqueEntityID('account-1'),
        categoryId: new UniqueEntityID('category-1'),
        debitCardId: new UniqueEntityID('debit-card-1'),
        type: TransactionType.Expense,
        amount: Money.fromCents(4590),
        description: 'Almoço',
        date: LocalDate.parse('2026-12-10'),
        status: TransactionStatus.Settled,
        createdAt: CREATED_AT,
      },
      new UniqueEntityID('transaction-1'),
    )

    const body = TransactionPresenter.toHTTP(transaction)

    expect(body).toEqual({
      id: 'transaction-1',
      accountId: 'account-1',
      destinationAccountId: null,
      categoryId: 'category-1',
      debitCardId: 'debit-card-1',
      type: 'expense',
      amount: { amountInCents: 4590, formatted: '45.90' },
      description: 'Almoço',
      date: '2026-12-10',
      status: 'settled',
      origin: 'manual',
      tagIds: [],
      recurrenceId: null,
      installment: null,
      createdAt: '2026-12-01T12:00:00.000Z',
    })
  })

  it('deve expor a descrição ausente como null', () => {
    const transaction = makeTransaction({ description: null })

    const body = TransactionPresenter.toHTTP(transaction)

    expect(body.description).toBeNull()
  })

  it('deve expor o cartão de débito ausente como null', () => {
    const transaction = makeTransaction({ debitCardId: null })

    const body = TransactionPresenter.toHTTP(transaction)

    expect(body.debitCardId).toBeNull()
  })

  it('deve expor a conta de origem e a conta de destino da transferência, sem categoria (RN-0043, RN-0044)', () => {
    const transaction = makeTransfer({ accountId: new UniqueEntityID('account-1'), destinationAccountId: new UniqueEntityID('account-2') })

    const body = TransactionPresenter.toHTTP(transaction)

    expect(body).toMatchObject({ type: 'transfer', accountId: 'account-1', destinationAccountId: 'account-2', categoryId: null })
  })

  it('deve expor os identificadores das tags da transação (RN-0037)', () => {
    const transaction = makeTransaction({ tagIds: [new UniqueEntityID('tag-1'), new UniqueEntityID('tag-2')] })

    const body = TransactionPresenter.toHTTP(transaction)

    expect(body.tagIds).toEqual(['tag-1', 'tag-2'])
  })

  it('deve expor a ocorrência calculada sem id, marcada e vinculada à série (RN-0063)', () => {
    const transaction = makeTransaction({ recurrenceId: new UniqueEntityID('recurrence-1') })

    const body = TransactionPresenter.listEntryToHTTP({ transaction, isCalculatedOccurrence: true })

    expect(body).toMatchObject({ id: null, isCalculatedOccurrence: true, recurrenceId: 'recurrence-1', installment: null })
  })

  it('deve expor na listagem a transação gravada com o id e sem a marca', () => {
    const transaction = makeTransaction({}, new UniqueEntityID('transaction-1'))

    const body = TransactionPresenter.listEntryToHTTP({ transaction, isCalculatedOccurrence: false })

    expect(body).toMatchObject({ id: 'transaction-1', isCalculatedOccurrence: false, recurrenceId: null })
  })

  it('deve expor a parcela pelo número, pelo total e pela repetição (RN-0064)', () => {
    const transaction = makeTransaction({ installment: Installment.create({ recurrenceId: 'recurrence-1', number: 2, total: 3 }) })

    const body = TransactionPresenter.toHTTP(transaction)

    expect(body.recurrenceId).toBe('recurrence-1')
    expect(body.installment).toEqual({ recurrenceId: 'recurrence-1', number: 2, total: 3 })
  })
})
