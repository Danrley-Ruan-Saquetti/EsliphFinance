import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountWithoutBalanceError } from '@domain/account/application/use-cases/errors/account-without-balance-error'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { AccountBalance, calculateAccountBalance } from '@domain/transaction/application/use-cases/calculate-account-balance'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetAccountBalanceRequest {
  accountId: string
  ownerId: string
}

type GetAccountBalanceError = ResourceNotFoundError | AccountWithoutBalanceError

export type GetAccountBalanceResponse = Either<GetAccountBalanceError, AccountBalance>

export class GetAccountBalanceUseCase implements UseCase<GetAccountBalanceRequest, GetAccountBalanceResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute({ accountId, ownerId }: GetAccountBalanceRequest): Promise<GetAccountBalanceResponse> {
    const user = await this.usersRepository.findById(ownerId)

    if (!user || user.isDeleted()) {
      return left(new ResourceNotFoundError('Usuário não encontrado'))
    }

    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    const { initialBalance } = account

    if (initialBalance === null) {
      return left(new AccountWithoutBalanceError())
    }

    const endOfCurrentMonth = this.clock.today(user.timeZone).endOfMonth()
    const { balance, projectedBalance } = await calculateAccountBalance(
      {
        transactionsRepository: this.transactionsRepository,
        refundsRepository: this.refundsRepository,
        balanceAdjustmentsRepository: this.balanceAdjustmentsRepository,
        invoicePaymentsRepository: this.invoicePaymentsRepository,
      },
      { accountId, initialBalance, plannedUntil: endOfCurrentMonth },
    )

    const recurrences = await this.recurrencesRepository.findManyStandard({ ownerId, accountId, to: endOfCurrentMonth })
    const plannedOccurrences = recurrences.reduce((sum, recurrence) => sum.add(recurrence.sumOccurrencesFor(account.id, { to: endOfCurrentMonth })), Money.zero())

    return right({ balance, projectedBalance: projectedBalance.add(plannedOccurrences) })
  }
}
