import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface GetTransactionRequest {
  transactionId: string
  ownerId: string
}

export type GetTransactionResponse = Either<ResourceNotFoundError, { transaction: Transaction }>

export class GetTransactionUseCase implements UseCase<GetTransactionRequest, GetTransactionResponse> {
  constructor(private readonly transactionsRepository: TransactionsRepository) {}

  async execute({ transactionId, ownerId }: GetTransactionRequest): Promise<GetTransactionResponse> {
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    return right({ transaction })
  }
}
