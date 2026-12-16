import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'

export interface DeleteAccountGroupRequest {
  accountGroupId: string
  ownerId: string
}

export type DeleteAccountGroupResponse = Either<ResourceNotFoundError, null>

export class DeleteAccountGroupUseCase implements UseCase<DeleteAccountGroupRequest, DeleteAccountGroupResponse> {
  constructor(private readonly accountGroupsRepository: AccountGroupsRepository) {}

  async execute({ accountGroupId, ownerId }: DeleteAccountGroupRequest): Promise<DeleteAccountGroupResponse> {
    const accountGroup = await this.accountGroupsRepository.findById(accountGroupId)

    if (!accountGroup || !accountGroup.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Grupo de contas não encontrado'))
    }

    await this.accountGroupsRepository.delete(accountGroup)

    return right(null)
  }
}
