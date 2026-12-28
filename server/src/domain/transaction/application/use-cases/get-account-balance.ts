import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountWithoutBalanceError } from '@domain/account/application/use-cases/errors/account-without-balance-error'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface GetAccountBalanceRequest {
  accountId: string
  ownerId: string
}

type GetAccountBalanceError = ResourceNotFoundError | AccountWithoutBalanceError

export type GetAccountBalanceResponse = Either<GetAccountBalanceError, { balance: Money; projectedBalance: Money }>

export class GetAccountBalanceUseCase implements UseCase<GetAccountBalanceRequest, GetAccountBalanceResponse> {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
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
    const totals = await this.transactionsRepository.sumSignedAmountsByAccountId(accountId, endOfCurrentMonth)
    const refunded = await this.refundsRepository.sumAmountsByAccountId(accountId)
    const paidInvoices = await this.invoicePaymentsRepository.sumAmountsByAccountId(accountId)
    const balance = initialBalance.add(totals.settled).add(refunded).subtract(paidInvoices)

    return right({ balance, projectedBalance: balance.add(totals.plannedUntil) })
  }
}
