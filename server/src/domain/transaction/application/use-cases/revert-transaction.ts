import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'

export interface RevertTransactionRequest {
  transactionId: string
  ownerId: string
}

export type RevertTransactionResponse = Either<ResourceNotFoundError | TransactionStatusConflictError, { transaction: Transaction }>

export class RevertTransactionUseCase implements UseCase<RevertTransactionRequest, RevertTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ transactionId, ownerId }: RevertTransactionRequest): Promise<RevertTransactionResponse> {
    return this.unitOfWork.run(async () => {
      const transaction = await this.transactionsRepository.findByIdForUpdate(transactionId)

      if (!transaction || !transaction.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Transação não encontrada'))
      }

      if (transaction.status === TransactionStatus.Planned) {
        return left(new TransactionStatusConflictError('A transação já está prevista'))
      }

      const refunded = await this.refundsRepository.sumAmountsByTransactionId(transactionId)

      if (refunded.amountInCents > 0) {
        return left(new TransactionStatusConflictError('A transação que possui estornos não pode ser revertida para prevista'))
      }

      transaction.revert()

      await this.transactionsRepository.save(transaction)

      return right({ transaction })
    })
  }
}
