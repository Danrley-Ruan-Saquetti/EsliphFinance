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
import { SettledTransactionWithFutureDateError } from '@domain/transaction/application/use-cases/errors/settled-transaction-with-future-date-error'
import { TransactionStatusConflictError } from '@domain/transaction/application/use-cases/errors/transaction-status-conflict-error'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface SettleTransactionRequest {
  transactionId: string
  ownerId: string
  date?: LocalDate
}

type SettleTransactionError = ResourceNotFoundError | TransactionStatusConflictError | SettledTransactionWithFutureDateError

export type SettleTransactionResponse = Either<SettleTransactionError, { transaction: Transaction }>

export class SettleTransactionUseCase implements UseCase<SettleTransactionRequest, SettleTransactionResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
    private readonly accountsRepository: AccountsRepository,
    private readonly invoicesRepository: InvoicesRepository,
  ) {}

  async execute({ transactionId, ownerId, date }: SettleTransactionRequest): Promise<SettleTransactionResponse> {
    const transaction = await this.transactionsRepository.findById(transactionId)

    if (!transaction || !transaction.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Transação não encontrada'))
    }

    if (transaction.status === TransactionStatus.Settled) {
      return left(new TransactionStatusConflictError('A transação já está efetivada'))
    }

    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const settledOn = date ?? transaction.date

    if (settledOn.isAfter(this.clock.today(user.timeZone))) {
      return left(new SettledTransactionWithFutureDateError())
    }

    transaction.settle(settledOn)

    return this.unitOfWork.run(async () => {
      if (date !== undefined) {
        await openInvoiceForEntry(this.accountsRepository, this.invoicesRepository, transaction.accountId.toString(), date)
      }

      await this.transactionsRepository.save(transaction)

      return right({ transaction })
    })
  }
}
