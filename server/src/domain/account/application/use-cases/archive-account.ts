import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountBalanceNotZeroError } from '@domain/account/application/use-cases/errors/account-balance-not-zero-error'
import { AccountHasActiveRecurrencesError } from '@domain/account/application/use-cases/errors/account-has-active-recurrences-error'
import { AccountHasPlannedTransactionsError } from '@domain/account/application/use-cases/errors/account-has-planned-transactions-error'
import { AvailableLimitDiffersFromLimitError } from '@domain/account/application/use-cases/errors/available-limit-differs-from-limit-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { InvoiceTotalsRepository } from '@domain/invoice/application/repositories/invoice-totals-repository'
import { InvoicesRepository } from '@domain/invoice/application/repositories/invoices-repository'
import { calculateAvailableLimit } from '@domain/invoice/application/use-cases/calculate-available-limit'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { calculateAccountBalance } from '@domain/transaction/application/use-cases/calculate-account-balance'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface ArchiveAccountRequest {
  accountId: string
  ownerId: string
}

type PendingEntriesError = AccountHasPlannedTransactionsError | AccountHasActiveRecurrencesError

type ArchiveAccountError = ResourceNotFoundError | AccountBalanceNotZeroError | AvailableLimitDiffersFromLimitError | PendingEntriesError

export type ArchiveAccountResponse = Either<ArchiveAccountError, { account: Account }>

export class ArchiveAccountUseCase implements UseCase<ArchiveAccountRequest, ArchiveAccountResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
    private readonly invoicesRepository: InvoicesRepository,
    private readonly invoiceTotalsRepository: InvoiceTotalsRepository,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
  ) {}

  execute({ accountId, ownerId }: ArchiveAccountRequest): Promise<ArchiveAccountResponse> {
    return this.unitOfWork.run(async () => {
      const user = await this.usersRepository.findById(ownerId)

      if (!user || user.isDeleted()) {
        return left(new ResourceNotFoundError('Usuário não encontrado'))
      }

      const account = await this.accountsRepository.findByIdForUpdate(accountId)

      if (!account || !account.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }

      if (account.isArchived()) {
        return right({ account })
      }

      const today = this.clock.today(user.timeZone)

      const error =
        (await this.validateBalance(account, today)) ??
        (await this.validateAvailableLimit(account, today)) ??
        (await this.validatePendingEntries(accountId, today))

      if (error) {
        return left(error)
      }

      account.archive(this.clock.now())

      await this.accountsRepository.save(account)

      return right({ account })
    })
  }

  private async validateBalance({ id, initialBalance }: Account, today: LocalDate): Promise<AccountBalanceNotZeroError | null> {
    if (initialBalance === null) {
      return null
    }

    const { balance } = await calculateAccountBalance(
      {
        transactionsRepository: this.transactionsRepository,
        refundsRepository: this.refundsRepository,
        balanceAdjustmentsRepository: this.balanceAdjustmentsRepository,
        invoicePaymentsRepository: this.invoicePaymentsRepository,
      },
      { accountId: id.toString(), initialBalance, plannedUntil: today },
    )

    return balance.equals(Money.zero()) ? null : new AccountBalanceNotZeroError()
  }

  private async validateAvailableLimit({ id, ownerId, creditCardTerms }: Account, today: LocalDate): Promise<AvailableLimitDiffersFromLimitError | null> {
    if (creditCardTerms === null) {
      return null
    }

    const { limit } = creditCardTerms

    const availableLimit = await calculateAvailableLimit(
      {
        invoicesRepository: this.invoicesRepository,
        invoiceTotalsRepository: this.invoiceTotalsRepository,
        invoicePaymentsRepository: this.invoicePaymentsRepository,
        recurrencesRepository: this.recurrencesRepository,
      },
      { ownerId: ownerId.toString(), accountId: id.toString(), limit, today },
    )

    return availableLimit.equals(limit) ? null : new AvailableLimitDiffersFromLimitError()
  }

  private async validatePendingEntries(accountId: string, today: LocalDate): Promise<PendingEntriesError | null> {
    if (await this.transactionsRepository.existsPlannedByAccountId(accountId)) {
      return new AccountHasPlannedTransactionsError()
    }

    const recurrences = await this.recurrencesRepository.findManyStandardByAccountId(accountId)

    if (recurrences.some(recurrence => recurrence.isActiveOn(today))) {
      return new AccountHasActiveRecurrencesError()
    }
    if (recurrences.some(recurrence => recurrence.hasOccurrences({ to: today }))) {
      return new AccountHasPlannedTransactionsError()
    }

    return null
  }
}
