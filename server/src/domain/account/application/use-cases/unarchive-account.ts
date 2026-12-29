import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'

export interface UnarchiveAccountRequest {
  accountId: string
  ownerId: string
}

export type UnarchiveAccountResponse = Either<ResourceNotFoundError, { account: Account }>

export class UnarchiveAccountUseCase implements UseCase<UnarchiveAccountRequest, UnarchiveAccountResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ accountId, ownerId }: UnarchiveAccountRequest): Promise<UnarchiveAccountResponse> {
    return this.unitOfWork.run(async () => {
      const account = await this.accountsRepository.findByIdForNoKeyUpdate(accountId)

      if (!account || !account.isOwnedBy(ownerId)) {
        return left(new ResourceNotFoundError('Conta não encontrada'))
      }

      account.unarchive()

      await this.accountsRepository.save(account)

      return right({ account })
    })
  }
}
