import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'
import { transactions, transactionTags } from '@infra/database/drizzle/schemas'

export type TransactionRecord = typeof transactions.$inferSelect & { installmentCount: number | null }

export class DrizzleTransactionMapper {
  static toDomain(record: TransactionRecord, tagIds: string[] = []): Transaction {
    return Transaction.create(
      {
        ownerId: new UniqueEntityID(record.ownerId),
        accountId: new UniqueEntityID(record.accountId),
        destinationAccountId: record.destinationAccountId === null ? null : new UniqueEntityID(record.destinationAccountId),
        categoryId: record.categoryId === null ? null : new UniqueEntityID(record.categoryId),
        debitCardId: record.debitCardId === null ? null : new UniqueEntityID(record.debitCardId),
        type: record.type as TransactionType,
        amount: Money.fromCents(record.amount),
        description: record.description,
        date: LocalDate.parse(record.date),
        status: record.status as TransactionStatus,
        origin: record.origin as TransactionOrigin,
        tagIds: tagIds.map(tagId => new UniqueEntityID(tagId)),
        recurrenceId: record.recurrenceId === null ? null : new UniqueEntityID(record.recurrenceId),
        installment: DrizzleTransactionMapper.toInstallment(record),
        occurrenceDate: record.occurrenceDate === null ? null : LocalDate.parse(record.occurrenceDate),
        isException: record.isException,
        createdAt: record.createdAt,
      },
      new UniqueEntityID(record.id),
    )
  }

  private static toInstallment({ recurrenceId, installmentNumber, installmentCount }: TransactionRecord): Installment | null {
    if (recurrenceId === null || installmentNumber === null || installmentCount === null) {
      return null
    }

    return Installment.create({ recurrenceId, number: installmentNumber, total: installmentCount })
  }

  static toPersistence(transaction: Transaction): typeof transactions.$inferInsert {
    return {
      id: transaction.id.toString(),
      ownerId: transaction.ownerId.toString(),
      accountId: transaction.accountId.toString(),
      destinationAccountId: transaction.destinationAccountId?.toString() ?? null,
      categoryId: transaction.categoryId?.toString() ?? null,
      debitCardId: transaction.debitCardId?.toString() ?? null,
      type: transaction.type,
      amount: transaction.amount.amountInCents,
      description: transaction.description,
      date: transaction.date.toString(),
      status: transaction.status,
      origin: transaction.origin,
      recurrenceId: transaction.recurrenceId?.toString() ?? null,
      installmentNumber: transaction.installment?.number ?? null,
      occurrenceDate: transaction.occurrenceDate?.toString() ?? null,
      isException: transaction.isException,
      createdAt: transaction.createdAt,
    }
  }

  static toTagsPersistence(transaction: Transaction): (typeof transactionTags.$inferInsert)[] {
    return transaction.tagIds.map(tagId => ({ transactionId: transaction.id.toString(), tagId: tagId.toString() }))
  }
}
