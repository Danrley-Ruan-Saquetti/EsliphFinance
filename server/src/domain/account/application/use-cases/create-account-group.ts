import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountGroupNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-group-name-already-in-use-error'
import { AccountGroup } from '@domain/account/enterprise/entities/account-group'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'

export interface CreateAccountGroupRequest {
  ownerId: string
  name: string
  type?: AccountGroupType
}

export type CreateAccountGroupResponse = Either<AccountGroupNameAlreadyInUseError, { accountGroup: AccountGroup }>

export class CreateAccountGroupUseCase implements UseCase<CreateAccountGroupRequest, CreateAccountGroupResponse> {
  constructor(private readonly accountGroupsRepository: AccountGroupsRepository) {}

  async execute({ ownerId, name, type }: CreateAccountGroupRequest): Promise<CreateAccountGroupResponse> {
    const accountGroup = AccountGroup.create({ ownerId: new UniqueEntityID(ownerId), name, type })
    const accountGroupWithSameName = await this.accountGroupsRepository.findByOwnerIdAndName(ownerId, name)

    if (accountGroupWithSameName) {
      return left(new AccountGroupNameAlreadyInUseError())
    }

    await this.accountGroupsRepository.create(accountGroup)

    return right({ accountGroup })
  }
}
