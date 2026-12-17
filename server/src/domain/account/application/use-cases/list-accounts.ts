import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { Account } from '@domain/account/enterprise/entities/account'

export interface ListAccountsRequest {
  ownerId: string
}

export type ListAccountsResponse = Either<never, { accounts: Account[] }>

export class ListAccountsUseCase implements UseCase<ListAccountsRequest, ListAccountsResponse> {
  constructor(private readonly accountsRepository: AccountsRepository) {}

  async execute({ ownerId }: ListAccountsRequest): Promise<ListAccountsResponse> {
    const accounts = await this.accountsRepository.findManyByOwnerId(ownerId)

    return right({ accounts })
  }
}
