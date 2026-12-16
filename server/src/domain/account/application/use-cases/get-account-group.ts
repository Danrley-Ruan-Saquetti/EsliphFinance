import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'

export interface GetAccountGroupRequest {
  accountGroupId: string
  ownerId: string
}

export type GetAccountGroupResponse = Either<ResourceNotFoundError, { accountGroup: AccountGroup }>

export class GetAccountGroupUseCase implements UseCase<GetAccountGroupRequest, GetAccountGroupResponse> {
  constructor(private readonly accountGroupsRepository: AccountGroupsRepository) {}

  async execute({ accountGroupId, ownerId }: GetAccountGroupRequest): Promise<GetAccountGroupResponse> {
    const accountGroup = await this.accountGroupsRepository.findById(accountGroupId)

    if (!accountGroup || !accountGroup.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Grupo de contas não encontrado'))
    }

    return right({ accountGroup })
  }
}
