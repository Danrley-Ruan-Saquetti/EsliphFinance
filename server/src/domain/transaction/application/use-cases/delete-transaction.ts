import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'

export interface DeleteTransactionRequest {
  transactionId: string
  ownerId: string
}

export type DeleteTransactionResponse = Either<ResourceNotFoundError, null>

export class DeleteTransactionUseCase implements UseCase<DeleteTransactionRequest, DeleteTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ transactionId, ownerId }: DeleteTransactionRequest): Promise<DeleteTransactionResponse> {
    return this.unitOfWork.run(async () => {
      const transaction = await this.transactionsRepository.findByIdForUpdate(transactionId)

      if (!transaction || !transaction.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Transação não encontrada'))
      }

      await this.refundsRepository.deleteManyByTransactionId(transactionId)
      await this.transactionsRepository.delete(transaction)

      return right(null)
    })
  }
}
