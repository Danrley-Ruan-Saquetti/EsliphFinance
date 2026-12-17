import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountGroupHasAccountsError } from '@domain/account/application/use-cases/errors/account-group-has-accounts-error'
import { AccountGroupNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-group-name-already-in-use-error'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export interface UpdateAccountGroupRequest {
  accountGroupId: string
  ownerId: string
  name?: string
  type?: AccountGroupType
}

type UpdateAccountGroupError = ResourceNotFoundError | AccountGroupHasAccountsError | AccountGroupNameAlreadyInUseError

export type UpdateAccountGroupResponse = Either<UpdateAccountGroupError, { accountGroup: AccountGroup }>

export class UpdateAccountGroupUseCase implements UseCase<UpdateAccountGroupRequest, UpdateAccountGroupResponse> {
  constructor(
    private readonly accountGroupsRepository: AccountGroupsRepository,
    private readonly accountsRepository: AccountsRepository,
  ) {}

  async execute({ accountGroupId, ownerId, name, type }: UpdateAccountGroupRequest): Promise<UpdateAccountGroupResponse> {
    const accountGroup = await this.accountGroupsRepository.findById(accountGroupId)

    if (!accountGroup || !accountGroup.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Grupo de contas não encontrado'))
    }

    const isChangingType = type !== undefined && type !== accountGroup.type

    if (isChangingType && (await this.accountsRepository.existsByGroupId(accountGroupId))) {
      return left(new AccountGroupHasAccountsError('O tipo do grupo de contas não pode ser alterado porque o grupo possui contas vinculadas'))
    }

    if (name !== undefined) {
      const accountGroupWithSameName = await this.accountGroupsRepository.findByOwnerIdAndName(ownerId, name)

      if (accountGroupWithSameName && !accountGroupWithSameName.equals(accountGroup)) {
        return left(new AccountGroupNameAlreadyInUseError())
      }

      accountGroup.rename(name)
    }

    if (isChangingType) {
      accountGroup.changeType(type)
    }

    await this.accountGroupsRepository.save(accountGroup)

    return right({ accountGroup })
  }
}
