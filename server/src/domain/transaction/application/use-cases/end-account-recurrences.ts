import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { RiskyAction } from '@core/risky-action'
import { UnitOfWork } from '@core/unit-of-work'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { UsersRepository } from '@domain/user/application/repositories/users-repository'

export interface EndAccountRecurrencesRequest {
  accountId: string
  ownerId: string
}

export type EndAccountRecurrencesResponse = Either<ResourceNotFoundError, null>

export class EndAccountRecurrencesUseCase extends RiskyAction<EndAccountRecurrencesRequest, ResourceNotFoundError, null> {
  constructor(
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly usersRepository: UsersRepository,
    private readonly clock: Clock,
    private readonly unitOfWork: UnitOfWork,
  ) {
    super()
  }

  protected executeConfirmed({ accountId, ownerId }: EndAccountRecurrencesRequest): Promise<EndAccountRecurrencesResponse> {
    return this.unitOfWork.run(async () => {
      const user = await this.usersRepository.findById(ownerId)

      if (!user || user.isDeleted()) {
        return left(new ResourceNotFoundError('Usuário não encontrado'))
      }

      const account = await this.accountsRepository.findByIdForNoKeyUpdate(accountId)

      if (!account || !account.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }

      const today = this.clock.today(user.timeZone)

      await this.recurrencesRepository.endAllStandardByAccountId(accountId, today)
      await this.transactionsRepository.deletePlannedInstallmentsByAccountIdAfter(accountId, today)

      return right(null)
    })
  }
}
