import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { TransactionPresenter } from '@infra/http/presenters/transaction-presenter'
import { makeTransaction } from '@tests/factories/make-transaction'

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
      categoryId: 'category-1',
      debitCardId: 'debit-card-1',
      type: 'expense',
      amount: { amountInCents: 4590, formatted: '45.90' },
      description: 'Almoço',
      date: '2026-12-10',
      status: 'settled',
      origin: 'manual',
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
})
