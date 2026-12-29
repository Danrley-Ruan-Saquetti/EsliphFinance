import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { SeriesEditor, SeriesEditorError } from '@domain/transaction/application/services/series-editor'
import { TransactionChanges, TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { IncompatibleTransactionFieldError } from '@domain/transaction/application/use-cases/errors/incompatible-transaction-field-error'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface EditTransactionRequest extends TransactionChanges {
  transactionId: string
  ownerId: string
  scope?: RecurrenceEditScope
}

export type EditTransactionResponse = Either<SeriesEditorError, { transaction: Transaction }>

export class EditTransactionUseCase implements UseCase<EditTransactionRequest, EditTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly transactionEditor: TransactionEditor,
    private readonly seriesEditor: SeriesEditor,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute(request: EditTransactionRequest): Promise<EditTransactionResponse> {
    return this.unitOfWork.run(() => this.edit(request))
  }

  private async edit({ transactionId, ownerId, scope = RecurrenceEditScope.OnlyThis, ...changes }: EditTransactionRequest): Promise<EditTransactionResponse> {
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    if (scope === RecurrenceEditScope.OnlyThis) {
      return this.editAlone(transaction, ownerId, changes)
    }

    if (transaction.recurrenceId === null) {
      return left(new IncompatibleTransactionFieldError('Somente a transação que se repete pode ser editada junto com as outras da série'))
    }

    return this.seriesEditor.edit({ recurrenceId: transaction.recurrenceId.toString(), ownerId, target: { transactionId }, scope, changes })
  }

  private async editAlone(unlocked: Transaction, ownerId: string, changes: TransactionChanges): Promise<EditTransactionResponse> {
    // As Contas vêm antes da Transação, na ordem do encerramento das repetições; a inversa daria impasse.
    await this.transactionEditor.lockNewAccounts(unlocked, changes)

    const transaction = await this.transactionsRepository.findByIdForUpdate(unlocked.id.toString())

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    const error = await this.transactionEditor.validate(transaction, changes)

    if (error) {
      return left(error)
    }

    this.transactionEditor.apply(transaction, changes)

    if (transaction.recurrenceId !== null) {
      transaction.markAsException()
    }

    await this.transactionEditor.attributeToInvoices(transaction, changes)
    await this.transactionsRepository.save(transaction)

    return right({ transaction })
  }
}
