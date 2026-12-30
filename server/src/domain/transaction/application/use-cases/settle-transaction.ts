import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { openInvoiceForEntry } from '@domain/invoice/application/use-cases/open-invoice-for-entry'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { settleOnDate, SettleOnDateError } from '@domain/transaction/application/use-cases/settle-on-date'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface SettleTransactionRequest {
  transactionId: string
  ownerId: string
  date?: LocalDate
}

export type SettleTransactionResponse = Either<SettleOnDateError | TransactionStatusConflictError, { transaction: Transaction }>

export class SettleTransactionUseCase implements UseCase<SettleTransactionRequest, SettleTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
    private readonly accountsRepository: AccountsRepository,
    private readonly invoicesRepository: InvoicesRepository,
  ) {}

  execute({ transactionId, ownerId, date }: SettleTransactionRequest): Promise<SettleTransactionResponse> {
    return this.unitOfWork.run(async () => {
      const transaction = await this.transactionsRepository.findByIdForUpdate(transactionId)

      if (!transaction || !transaction.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Transação não encontrada'))
      }

      if (transaction.status === TransactionStatus.Settled) {
        return left(new TransactionStatusConflictError('A transação já está efetivada'))
      }

      const error = await settleOnDate(this.usersRepository, this.clock, transaction, date)

      if (error) {
        return left(error)
      }

      if (date !== undefined) {
        await openInvoiceForEntry(this.accountsRepository, this.invoicesRepository, transaction.accountId.toString(), date)
      }

      await this.transactionsRepository.save(transaction)

      return right({ transaction })
    })
  }
}
