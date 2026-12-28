import { TransactionListEntry } from '@domain/transaction/application/use-cases/find-transaction-entries'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { MoneyPresenter } from '@infra/http/presenters/money-presenter'

export class TransactionPresenter {
  static toHTTP(transaction: Transaction) {
    const { installment } = transaction

    return {
      id: transaction.id.toString(),
      accountId: transaction.accountId.toString(),
      destinationAccountId: transaction.destinationAccountId?.toString() ?? null,
      categoryId: transaction.categoryId?.toString() ?? null,
      debitCardId: transaction.debitCardId?.toString() ?? null,
      type: transaction.type,
      amount: MoneyPresenter.toHTTP(transaction.amount),
      description: transaction.description,
      date: transaction.date.toString(),
      status: transaction.status,
      origin: transaction.origin,
      tagIds: transaction.tagIds.map(tagId => tagId.toString()),
      recurrenceId: transaction.recurrenceId?.toString() ?? null,
      installment: installment && { recurrenceId: installment.recurrenceId, number: installment.number, total: installment.total },
      createdAt: transaction.createdAt.toISOString(),
    }
  }

  static listEntryToHTTP({ transaction, isCalculatedOccurrence }: TransactionListEntry) {
    const body = TransactionPresenter.toHTTP(transaction)

    return { ...body, id: isCalculatedOccurrence ? null : body.id, isCalculatedOccurrence }
  }
}
