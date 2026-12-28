import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { openInvoiceForEntry } from '@domain/invoice/application/use-cases/open-invoice-for-entry'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { RefundDateOutOfRangeError } from '@domain/transaction/application/use-cases/errors/refund-date-out-of-range-error'
import { RefundsExceedTransactionAmountError } from '@domain/transaction/application/use-cases/errors/refunds-exceed-transaction-amount-error'
import { TransactionNotRefundableError } from '@domain/transaction/application/use-cases/errors/transaction-not-refundable-error'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { Refund } from '@domain/transaction/enterprise/entities/refund'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { TransactionType } from '@domain/transaction/enterprise/entities/transaction-type'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface RegisterRefundRequest {
  transactionId: string
  ownerId: string
  amount: Money
  date: LocalDate
}

type RegisterRefundError =
  | ResourceNotFoundError
  | TransactionNotRefundableError
  | TransactionStatusConflictError
  | RefundDateOutOfRangeError
  | RefundsExceedTransactionAmountError

export type RegisterRefundResponse = Either<RegisterRefundError, { refund: Refund }>

export class RegisterRefundUseCase implements UseCase<RegisterRefundRequest, RegisterRefundResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
    private readonly accountsRepository: AccountsRepository,
    private readonly invoicesRepository: InvoicesRepository,
  ) {}

  execute({ transactionId, ownerId, amount, date }: RegisterRefundRequest): Promise<RegisterRefundResponse> {
    return this.unitOfWork.run(async () => {
      const transaction = await this.transactionsRepository.findByIdForUpdate(transactionId)

      if (!transaction || !transaction.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Transação não encontrada'))
      }

      if (transaction.type !== TransactionType.Expense) {
        return left(new TransactionNotRefundableError())
      }

      if (transaction.status !== TransactionStatus.Settled) {
        return left(new TransactionStatusConflictError('O estorno só pode ser registrado para uma transação efetivada'))
      }

      if (date.isBefore(transaction.date)) {
        return left(new RefundDateOutOfRangeError('A data do estorno não pode ser anterior à data da transação'))
      }

      const user = await this.usersRepository.findById(ownerId)

      if (!user || user.isDeleted()) {
        return left(new ResourceNotFoundError('Usuário não encontrado'))
      }

      if (date.isAfter(this.clock.today(user.timeZone))) {
        return left(new RefundDateOutOfRangeError('A data do estorno não pode ser futura'))
      }

      const refund = Refund.create({ ownerId: transaction.ownerId, transactionId: transaction.id, amount, date })

      const refunded = await this.refundsRepository.sumAmountsByTransactionId(transactionId)

      if (refunded.add(amount).amountInCents > transaction.amount.amountInCents) {
        return left(new RefundsExceedTransactionAmountError())
      }

      await openInvoiceForEntry(this.accountsRepository, this.invoicesRepository, transaction.accountId.toString(), date)
      await this.refundsRepository.create(refund)

      return right({ refund })
    })
  }
}
