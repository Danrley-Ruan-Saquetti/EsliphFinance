import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'

export interface DeleteTransactionRequest {
  transactionId: string
  ownerId: string
}

export type DeleteTransactionResponse = Either<ResourceNotFoundError, null>

export class DeleteTransactionUseCase implements UseCase<DeleteTransactionRequest, DeleteTransactionResponse> {
  constructor(private readonly transactionsRepository: TransactionsRepository) {}

  async execute({ transactionId, ownerId }: DeleteTransactionRequest): Promise<DeleteTransactionResponse> {
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    await this.transactionsRepository.delete(transaction)

    return right(null)
  }
}
