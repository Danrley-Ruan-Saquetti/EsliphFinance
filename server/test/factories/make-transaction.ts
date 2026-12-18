import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Transaction, TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export function makeTransaction(override: Partial<TransactionProps> = {}, id?: UniqueEntityID): Transaction {
  return Transaction.create(
    {
      ownerId: new UniqueEntityID(),
      accountId: new UniqueEntityID(),
      categoryId: new UniqueEntityID(),
      debitCardId: null,
      type: TransactionType.Expense,
      amount: Money.fromCents(4590),
      description: 'Almoço',
      date: LocalDate.parse('2026-12-10'),
      status: TransactionStatus.Settled,
      origin: TransactionOrigin.Manual,
      ...override,
    },
    id,
  )
}
