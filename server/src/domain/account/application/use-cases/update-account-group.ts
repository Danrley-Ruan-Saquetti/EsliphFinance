import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountGroupNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-group-name-already-in-use-error'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export interface UpdateAccountGroupRequest {
  accountGroupId: string
  ownerId: string
  name?: string
  type?: AccountGroupType
}

export type UpdateAccountGroupResponse = Either<ResourceNotFoundError | AccountGroupNameAlreadyInUseError, { accountGroup: AccountGroup }>

export class UpdateAccountGroupUseCase implements UseCase<UpdateAccountGroupRequest, UpdateAccountGroupResponse> {
  constructor(private readonly accountGroupsRepository: AccountGroupsRepository) {}

  async execute({ accountGroupId, ownerId, name, type }: UpdateAccountGroupRequest): Promise<UpdateAccountGroupResponse> {
    const accountGroup = await this.accountGroupsRepository.findById(accountGroupId)

    if (!accountGroup || !accountGroup.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Grupo de contas não encontrado'))
    }

    if (name !== undefined) {
      const accountGroupWithSameName = await this.accountGroupsRepository.findByOwnerIdAndName(ownerId, name)

      if (accountGroupWithSameName && !accountGroupWithSameName.equals(accountGroup)) {
        return left(new AccountGroupNameAlreadyInUseError())
      }

      accountGroup.rename(name)
    }

    if (type !== undefined) {
      accountGroup.changeType(type)
    }

    await this.accountGroupsRepository.save(accountGroup)

    return right({ accountGroup })
  }
}
