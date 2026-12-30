import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { IncompatibleTransactionFieldError } from '@domain/transaction/application/use-cases/errors/incompatible-transaction-field-error'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'

export interface DeleteTransactionRequest {
  transactionId: string
  ownerId: string
  scope?: RecurrenceEditScope
}

export type DeleteTransactionResponse = Either<ResourceNotFoundError | IncompatibleTransactionFieldError, null>

export class DeleteTransactionUseCase implements UseCase<DeleteTransactionRequest, DeleteTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly seriesRemover: SeriesRemover,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ transactionId, ownerId, scope = RecurrenceEditScope.OnlyThis }: DeleteTransactionRequest): Promise<DeleteTransactionResponse> {
    return this.unitOfWork.run(() =>
      scope === RecurrenceEditScope.OnlyThis ? this.deleteAlone(transactionId, ownerId) : this.deleteFromSeries(transactionId, ownerId, scope),
    )
  }

  private async deleteAlone(transactionId: string, ownerId: string): Promise<DeleteTransactionResponse> {
    const transaction = await this.transactionsRepository.findByIdForUpdate(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    await this.refundsRepository.deleteManyByTransactionId(transactionId)
    await this.transactionsRepository.delete(transaction)

    return right(null)
  }

  private async deleteFromSeries(
    transactionId: string,
    ownerId: string,
    scope: RecurrenceEditScope.ThisAndFuture | RecurrenceEditScope.All,
  ): Promise<DeleteTransactionResponse> {
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    if (transaction.recurrenceId === null) {
      return left(new IncompatibleTransactionFieldError('Somente a transação que se repete pode ser excluída junto com as outras da série'))
    }

    return this.seriesRemover.remove({ recurrenceId: transaction.recurrenceId.toString(), ownerId, target: { transactionId }, scope })
  }
}
