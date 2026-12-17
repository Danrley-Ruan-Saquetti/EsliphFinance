import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountGroupHasAccountsError } from '@domain/account/application/use-cases/errors/account-group-has-accounts-error'

export interface DeleteAccountGroupRequest {
  accountGroupId: string
  ownerId: string
}

export type DeleteAccountGroupResponse = Either<ResourceNotFoundError | AccountGroupHasAccountsError, null>

export class DeleteAccountGroupUseCase implements UseCase<DeleteAccountGroupRequest, DeleteAccountGroupResponse> {
  constructor(
    private readonly accountGroupsRepository: AccountGroupsRepository,
    private readonly accountsRepository: AccountsRepository,
  ) {}

  async execute({ accountGroupId, ownerId }: DeleteAccountGroupRequest): Promise<DeleteAccountGroupResponse> {
    const accountGroup = await this.accountGroupsRepository.findById(accountGroupId)

    if (!accountGroup || !accountGroup.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Grupo de contas não encontrado'))
    }

    const hasAccounts = await this.accountsRepository.existsByGroupId(accountGroupId)

    if (hasAccounts) {
      return left(new AccountGroupHasAccountsError('O grupo de contas não pode ser excluído porque possui contas vinculadas'))
    }

    await this.accountGroupsRepository.delete(accountGroup)

    return right(null)
  }
}
