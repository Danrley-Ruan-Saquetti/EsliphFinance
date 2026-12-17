import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountFieldsByGroupType, findFieldIncompatibleWithGroupType } from '@domain/account/application/use-cases/account-fields-by-group-type'
import { AccountNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-name-already-in-use-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'

export interface UpdateAccountRequest extends AccountFieldsByGroupType {
  accountId: string
  ownerId: string
  groupId?: string
  name?: string
  icon?: string
  color?: string
}

type UpdateAccountError = ResourceNotFoundError | IncompatibleAccountGroupTypeError | AccountNameAlreadyInUseError

export type UpdateAccountResponse = Either<UpdateAccountError, { account: Account }>

export class UpdateAccountUseCase implements UseCase<UpdateAccountRequest, UpdateAccountResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly accountGroupsRepository: AccountGroupsRepository,
  ) {}

  async execute({ accountId, ownerId, groupId, name, icon, color, ...groupTypeFields }: UpdateAccountRequest): Promise<UpdateAccountResponse> {
    const account = await this.accountsRepository.findById(accountId)

    if (!account || !account.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Conta não encontrada'))
    }

    const incompatibleFieldError = findFieldIncompatibleWithGroupType(account.groupType, groupTypeFields)

    if (incompatibleFieldError) {
      return left(incompatibleFieldError)
    }

    const targetGroupResult = await this.resolveTargetGroupId(account, groupId)

    if (targetGroupResult.isLeft()) {
      return left(targetGroupResult.value)
    }

    if (name !== undefined) {
      const accountWithSameName = await this.accountsRepository.findByOwnerIdAndName(ownerId, name)

      if (accountWithSameName && !accountWithSameName.equals(account)) {
        return left(new AccountNameAlreadyInUseError())
      }
    }

    account.moveTo(targetGroupResult.value)
    account.rename(name ?? account.name)
    account.changeIcon(icon ?? account.icon)
    account.changeColor(color ?? account.color)
    this.applyGroupTypeFields(account, groupTypeFields)

    await this.accountsRepository.save(account)

    return right({ account })
  }

  private async resolveTargetGroupId(account: Account, groupId: string | undefined): Promise<Either<ResourceNotFoundError | IncompatibleAccountGroupTypeError, UniqueEntityID>> {
    if (groupId === undefined) {
      return right(account.groupId)
    }

    const accountGroup = await this.accountGroupsRepository.findById(groupId)

    if (!accountGroup || !accountGroup.isOwnedBy(account.ownerId.toString())) {
      return left(new ResourceNotFoundError('Grupo de contas não encontrado'))
    }

    // Recusar a troca entre tipos é provisório até a DA-0007 ser decidida.
    if (accountGroup.type !== account.groupType) {
      return left(new IncompatibleAccountGroupTypeError('A conta não pode ir para um grupo de outro tipo'))
    }

    return right(accountGroup.id)
  }

  private applyGroupTypeFields(account: Account, { initialBalance, limit, closingDay, dueDay }: AccountFieldsByGroupType): void {
    if (initialBalance !== undefined) {
      account.changeInitialBalance(initialBalance)
    }

    const creditCardTerms = account.creditCardTerms

    if (creditCardTerms && (limit !== undefined || closingDay !== undefined || dueDay !== undefined)) {
      account.changeCreditCardTerms(
        CreditCardTerms.create({
          limit: limit ?? creditCardTerms.limit,
          closingDay: closingDay ?? creditCardTerms.closingDay,
          dueDay: dueDay ?? creditCardTerms.dueDay,
        }),
      )
    }
  }
}
