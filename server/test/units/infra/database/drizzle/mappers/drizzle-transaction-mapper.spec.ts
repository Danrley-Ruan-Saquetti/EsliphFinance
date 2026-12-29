import { describe, expect, it } from 'vitest'

import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'
import { DrizzleTransactionMapper, TransactionRecord } from '@infra/database/drizzle/mappers/drizzle-transaction-mapper'
import { makeTransaction, makeTransfer } from '@tests/factories/make-transaction'

const TRANSACTION_ID = '0b4d6c1e-7f2a-4c3b-9d8e-1a2b3c4d5e6f'
const OWNER_ID = '1c5e7d2f-8a3b-4d4c-8e9f-2b3c4d5e6f70'
const ACCOUNT_ID = '2d6f8e3a-9b4c-4e5d-9f0a-3c4d5e6f7081'
const DESTINATION_ACCOUNT_ID = '5a9c1b6d-2e7f-4b8a-8c3d-6f708192a3b4'
const CATEGORY_ID = '3e7a9f4b-0c5d-4f6e-8a1b-4d5e6f708192'
const DEBIT_CARD_ID = '4f8b0a5c-1d6e-4a7f-9b2c-5e6f708192a3'
const TAG_ID = '6b0d2c7e-3f8a-4c9b-9d4e-708192a3b4c5'
const OTHER_TAG_ID = '7c1e3d8f-4a9b-4dac-8e5f-8192a3b4c5d6'
const RECURRENCE_ID = '8d2f4e9a-5bac-4ebd-9f60-92a3b4c5d6e7'
const CREATED_AT = new Date('2026-12-01T12:00:00Z')

describe('DrizzleTransactionMapper', () => {
  it('deve converter o registro em entidade, com o valor em centavos e a data de calendário (RNF-0004, RN-0128)', () => {
    const record = {
      id: TRANSACTION_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      destinationAccountId: null,
      categoryId: CATEGORY_ID,
      debitCardId: null,
      type: 'income' as const,
      amount: 123456,
      description: 'Salário',
      date: '2026-12-05',
      status: 'planned' as const,
      origin: 'manual' as const,
      recurrenceId: null,
      installmentNumber: null,
      occurrenceDate: null,
      isException: false,
      installmentCount: null,
      createdAt: CREATED_AT,
    }

    const transaction = DrizzleTransactionMapper.toDomain(record)

    expect(transaction.id.toString()).toBe(TRANSACTION_ID)
    expect(transaction.ownerId.toString()).toBe(OWNER_ID)
    expect(transaction.accountId.toString()).toBe(ACCOUNT_ID)
    expect(transaction.categoryId?.toString()).toBe(CATEGORY_ID)
    expect(transaction.destinationAccountId).toBeNull()
    expect(transaction.debitCardId).toBeNull()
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
      destinationAccountId: null,
      categoryId: CATEGORY_ID,
      debitCardId: null,
      type: 'expense' as const,
      amount: 100,
      description: null,
      date: '2026-12-05',
      status: 'settled' as const,
      origin: 'manual' as const,
      recurrenceId: null,
      installmentNumber: null,
      occurrenceDate: null,
      isException: false,
      installmentCount: null,
      createdAt: CREATED_AT,
    }

    const transaction = DrizzleTransactionMapper.toDomain(record)

    expect(transaction.description).toBeNull()
  })

  it('deve converter o registro da despesa com cartão de débito (RN-0102)', () => {
    const record = {
      id: TRANSACTION_ID,
      ownerId: OWNER_ID,
      accountId: ACCOUNT_ID,
      destinationAccountId: null,
      categoryId: CATEGORY_ID,
      debitCardId: DEBIT_CARD_ID,
      type: 'expense' as const,
      amount: 100,
      description: null,
      date: '2026-12-05',
      status: 'settled' as const,
      origin: 'manual' as const,
      recurrenceId: null,
      installmentNumber: null,
      occurrenceDate: null,
      isException: false,
      installmentCount: null,
      createdAt: CREATED_AT,
    }

    const transaction = DrizzleTransactionMapper.toDomain(record)

    expect(transaction.debitCardId?.toString()).toBe(DEBIT_CARD_ID)
  })

  it('deve converter nos dois sentidos a transferência, com a conta de destino e sem categoria nem cartão de débito (RN-0043, RN-0044)', () => {
    const transaction = makeTransfer({ destinationAccountId: new UniqueEntityID(DESTINATION_ACCOUNT_ID) })

    const restored = DrizzleTransactionMapper.toDomain(DrizzleTransactionMapper.toPersistence(transaction) as Parameters<typeof DrizzleTransactionMapper.toDomain>[0])

    expect(restored.destinationAccountId?.toString()).toBe(DESTINATION_ACCOUNT_ID)
    expect(restored.categoryId).toBeNull()
    expect(restored.debitCardId).toBeNull()
  })

  it('deve converter em registro a entidade com cartão de débito', () => {
    const transaction = makeTransaction(
      {
        ownerId: new UniqueEntityID(OWNER_ID),
        accountId: new UniqueEntityID(ACCOUNT_ID),
        categoryId: new UniqueEntityID(CATEGORY_ID),
        debitCardId: new UniqueEntityID(DEBIT_CARD_ID),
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
      destinationAccountId: null,
      categoryId: CATEGORY_ID,
      debitCardId: DEBIT_CARD_ID,
      type: 'expense',
      amount: 4590,
      description: null,
      date: '2026-02-28',
      status: 'settled',
      origin: 'manual',
      recurrenceId: null,
      installmentNumber: null,
      occurrenceDate: null,
      isException: false,
      createdAt: CREATED_AT,
    })
  })

  it('deve converter o registro com as tags da transação (RN-0037)', () => {
    const record = DrizzleTransactionMapper.toPersistence(makeTransaction({}, new UniqueEntityID(TRANSACTION_ID))) as Parameters<typeof DrizzleTransactionMapper.toDomain>[0]

    const transaction = DrizzleTransactionMapper.toDomain(record, [TAG_ID, OTHER_TAG_ID])

    expect(transaction.tagIds.map(tagId => tagId.toString())).toEqual([TAG_ID, OTHER_TAG_ID])
  })

  it('deve converter o registro sem tags quando a transação não as possui (RN-0037)', () => {
    const record = DrizzleTransactionMapper.toPersistence(makeTransaction()) as Parameters<typeof DrizzleTransactionMapper.toDomain>[0]

    const transaction = DrizzleTransactionMapper.toDomain(record)

    expect(transaction.tagIds).toEqual([])
  })

  it('deve converter as tags da entidade em registros de vínculo (RN-0037)', () => {
    const transaction = makeTransaction({ tagIds: [new UniqueEntityID(TAG_ID), new UniqueEntityID(OTHER_TAG_ID)] }, new UniqueEntityID(TRANSACTION_ID))

    const records = DrizzleTransactionMapper.toTagsPersistence(transaction)

    expect(records).toEqual([
      { transactionId: TRANSACTION_ID, tagId: TAG_ID },
      { transactionId: TRANSACTION_ID, tagId: OTHER_TAG_ID },
    ])
  })

  it('deve manter nos dois sentidos o vínculo da transação com a repetição "Padrão", que não tem parcela (RN-0060)', () => {
    const recurrenceId = new UniqueEntityID(RECURRENCE_ID)

    const persisted = DrizzleTransactionMapper.toPersistence(makeTransaction({ recurrenceId }))
    const restored = DrizzleTransactionMapper.toDomain({ ...persisted, installmentCount: null } as TransactionRecord)

    expect(persisted).toMatchObject({ recurrenceId: RECURRENCE_ID, installmentNumber: null })
    expect(restored.recurrenceId).toEqual(recurrenceId)
    expect(restored.installment).toBeNull()
  })

  it('deve converter nos dois sentidos a parcela, com o total vindo da repetição (RN-0064)', () => {
    const installment = Installment.create({ recurrenceId: RECURRENCE_ID, number: 2, total: 3 })

    const persisted = DrizzleTransactionMapper.toPersistence(makeTransaction({ installment }))
    const restored = DrizzleTransactionMapper.toDomain({ ...persisted, installmentCount: 3 } as TransactionRecord)

    expect(persisted).toMatchObject({ recurrenceId: RECURRENCE_ID, installmentNumber: 2 })
    expect(restored.installment).toEqual(installment)
  })

  it('deve manter nos dois sentidos a data original e a marca de exceção da ocorrência gravada (RN-0063, RN-0067)', () => {
    const occurrenceDate = LocalDate.parse('2027-01-10')
    const occurrence = makeTransaction({ recurrenceId: new UniqueEntityID(RECURRENCE_ID), occurrenceDate, isException: true })

    const persisted = DrizzleTransactionMapper.toPersistence(occurrence)
    const restored = DrizzleTransactionMapper.toDomain({ ...persisted, installmentCount: null } as TransactionRecord)

    expect(persisted).toMatchObject({ occurrenceDate: '2027-01-10', isException: true })
    expect(restored.occurrenceDate).toEqual(occurrenceDate)
    expect(restored.isException).toBe(true)
  })
})
