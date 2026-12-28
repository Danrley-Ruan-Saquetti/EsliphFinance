import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { Money } from '@core/value-objects/money'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountWithoutBalanceError } from '@domain/account/application/use-cases/errors/account-without-balance-error'
import { InvoicePaymentsRepository } from '@domain/invoice/application/repositories/invoice-payments-repository'
import { BalanceAdjustmentsRepository } from '@domain/transaction/application/repositories/balance-adjustments-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { calculateAccountBalance } from '@domain/transaction/application/use-cases/calculate-account-balance'
import { BalanceAdjustment } from '@domain/transaction/enterprise/entities/balance-adjustment'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface RegisterBalanceAdjustmentRequest {
  accountId: string
  ownerId: string
  actualBalance: Money
}

type RegisterBalanceAdjustmentError = ResourceNotFoundError | AccountWithoutBalanceError

export type RegisterBalanceAdjustmentResponse = Either<RegisterBalanceAdjustmentError, { balanceAdjustment: BalanceAdjustment }>

export class RegisterBalanceAdjustmentUseCase implements UseCase<RegisterBalanceAdjustmentRequest, RegisterBalanceAdjustmentResponse> {
  constructor(
    private readonly balanceAdjustmentsRepository: BalanceAdjustmentsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly invoicePaymentsRepository: InvoicePaymentsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ accountId, ownerId, actualBalance }: RegisterBalanceAdjustmentRequest): Promise<RegisterBalanceAdjustmentResponse> {
    return this.unitOfWork.run(async () => {
      const user = await this.usersRepository.findById(ownerId)

      if (!user || user.isDeleted()) {
        return left(new ResourceNotFoundError('Usuário não encontrado'))
      }

      const account = await this.accountsRepository.findByIdForUpdate(accountId)

      if (!account || !account.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }

      const { initialBalance } = account

      if (initialBalance === null) {
        return left(new AccountWithoutBalanceError())
      }

      const today = this.clock.today(user.timeZone)
      const { balance } = await calculateAccountBalance(
        {
          transactionsRepository: this.transactionsRepository,
          refundsRepository: this.refundsRepository,
          balanceAdjustmentsRepository: this.balanceAdjustmentsRepository,
          invoicePaymentsRepository: this.invoicePaymentsRepository,
        },
        { accountId, initialBalance, plannedUntil: today },
      )

      const balanceAdjustment = BalanceAdjustment.create({
        ownerId: account.ownerId,
        accountId: account.id,
        amount: actualBalance.subtract(balance),
        date: today,
      })

      await this.balanceAdjustmentsRepository.create(balanceAdjustment)

      return right({ balanceAdjustment })
    })
  }
}
