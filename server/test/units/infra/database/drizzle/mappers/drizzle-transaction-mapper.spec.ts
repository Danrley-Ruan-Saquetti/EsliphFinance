import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { DrizzleTransactionMapper } from '@infra/database/drizzle/mappers/drizzle-transaction-mapper'
import { makeTransaction } from '@tests/factories/make-transaction'

const TRANSACTION_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const OWNER_ID = '1c5e7d2f-8a3b-4d4c-8e9f-2b3c4d5e6f70'
const ACCOUNT_ID = '2d6f8e3a-9b4c-4e5d-9f0a-3c4d5e6f7081'
const CATEGORY_ID = '3e7a9f4b-0c5d-4f6e-8a1b-4d5e6f708192'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('DrizzleTransactionMapper', () => {
  it('deve converter o registro em entidade, com o valor em centavos e a data de calendário (RNF-0004, RN-0128)', () => {
    const record = {
      id: TRANSACTION_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      categoryId: CATEGORY_ID,
      type: 'income' as const,
      amount: 123456,
      description: 'Salário',
      date: '2026-12-05',
      status: 'planned' as const,
      origin: 'manual' as const,
      createdAt: CREATED_AT,
    }

    const transaction = DrizzleTransactionMapper.toDomain(record)

    expect(transaction.id.toString()).toBe(TRANSACTION_ID)
    expect(transaction.ownerId.toString()).toBe(OWNER_ID)
    expect(transaction.accountId.toString()).toBe(ACCOUNT_ID)
    expect(transaction.categoryId?.toString()).toBe(CATEGORY_ID)
    expect(transaction.type).toBe(TransactionType.Income)
    expect(transaction.amount.amountInCents).toBe(123456)
    expect(transaction.description).toBe('Salário')
    expect(transaction.date.toString()).toBe('2026-12-05')
    expect(transaction.status).toBe(TransactionStatus.Planned)
    expect(transaction.origin).toBe(TransactionOrigin.Manual)
    expect(transaction.createdAt).toEqual(CREATED_AT)
  })

  it('deve converter o registro sem descrição', () => {
    const record = {
      id: TRANSACTION_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      categoryId: CATEGORY_ID,
      type: 'expense' as const,
      amount: 100,
      description: null,
      date: '2026-12-05',
      status: 'settled' as const,
      origin: 'manual' as const,
      createdAt: CREATED_AT,
    }

    const transaction = DrizzleTransactionMapper.toDomain(record)

    expect(transaction.description).toBeNull()
  })

  it('deve converter a entidade em registro', () => {
    const transaction = makeTransaction(
      {
        ownerId: new UniqueEntityID(OWNER_ID),
        accountId: new UniqueEntityID(ACCOUNT_ID),
        categoryId: new UniqueEntityID(CATEGORY_ID),
        type: TransactionType.Expense,
        amount: Money.fromCents(4590),
        description: null,
        date: LocalDate.parse('2026-02-28'),
        status: TransactionStatus.Settled,
        createdAt: CREATED_AT,
      },
      new UniqueEntityID(TRANSACTION_ID),
    )

    const record = DrizzleTransactionMapper.toPersistence(transaction)

    expect(record).toEqual({
      id: TRANSACTION_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      categoryId: CATEGORY_ID,
      type: 'expense',
      amount: 4590,
      description: null,
      date: '2026-02-28',
      status: 'settled',
      origin: 'manual',
      createdAt: CREATED_AT,
    })
  })
})
