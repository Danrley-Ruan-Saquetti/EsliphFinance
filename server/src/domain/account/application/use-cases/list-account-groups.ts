import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'

export interface ListAccountGroupsRequest {
  ownerId: string
}

export type ListAccountGroupsResponse = Either<never, { accountGroups: AccountGroup[] }>

export class ListAccountGroupsUseCase implements UseCase<ListAccountGroupsRequest, ListAccountGroupsResponse> {
  constructor(private readonly accountGroupsRepository: AccountGroupsRepository) {}

  async execute({ ownerId }: ListAccountGroupsRequest): Promise<ListAccountGroupsResponse> {
    const accountGroups = await this.accountGroupsRepository.findManyByOwnerId(ownerId)

    return right({ accountGroups })
  }
}
