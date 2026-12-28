import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { TransactionNotRefundableError } from '@domain/transaction/application/use-cases/errors/transaction-not-refundable-error'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'

export interface RegisterRefundRequest {
  transactionId: string
  ownerId: string
  amount: Money
  date: LocalDate
}

type RegisterRefundError = ResourceNotFoundError | TransactionNotRefundableError | TransactionStatusConflictError | RefundsExceedTransactionAmountError

export type RegisterRefundResponse = Either<RegisterRefundError, { refund: Refund }>

export class RegisterRefundUseCase implements UseCase<RegisterRefundRequest, RegisterRefundResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
  ) {}

  async execute({ transactionId, ownerId, amount, date }: RegisterRefundRequest): Promise<RegisterRefundResponse> {
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    if (transaction.type !== TransactionType.Expense) {
      return left(new TransactionNotRefundableError())
    }

    if (transaction.status !== TransactionStatus.Settled) {
      return left(new TransactionStatusConflictError('O estorno só pode ser registrado para uma transação efetivada'))
    }

    const refund = Refund.create({ ownerId: transaction.ownerId, transactionId: transaction.id, amount, date })

    const refunded = await this.refundsRepository.sumAmountsByTransactionId(transactionId)

    if (refunded.add(amount).amountInCents > transaction.amount.amountInCents) {
      return left(new RefundsExceedTransactionAmountError())
    }

    await this.refundsRepository.create(refund)

    return right({ refund })
  }
}
