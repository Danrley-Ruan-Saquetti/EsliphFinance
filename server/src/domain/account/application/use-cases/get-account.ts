import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'

export interface GetAccountRequest {
  accountId: string
  ownerId: string
}

export type GetAccountResponse = Either<ResourceNotFoundError, { account: Account }>

export class GetAccountUseCase implements UseCase<GetAccountRequest, GetAccountResponse> {
  constructor(private readonly accountsRepository: AccountsRepository) {}

  async execute({ accountId, ownerId }: GetAccountRequest): Promise<GetAccountResponse> {
    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    return right({ account })
  }
}
