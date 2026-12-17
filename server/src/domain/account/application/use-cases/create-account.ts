import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { Money } from '@core/value-objects/money'
import { AccountGroupsRepository } from '@domain/account/application/repositories/account-groups-repository'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { AccountFieldsByGroupType, findFieldIncompatibleWithGroupType } from '@domain/account/application/use-cases/account-fields-by-group-type'
import { AccountNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/account-name-already-in-use-error'
import { CreditCardTermsRequiredError } from '@domain/account/application/use-cases/errors/credit-card-terms-required-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { Account } from '@domain/account/enterprise/entities/account'
import { AccountGroupType } from '@domain/account/enterprise/entities/account-group-type'
import { CreditCardTerms } from '@domain/account/enterprise/value-objects/credit-card-terms'

export interface CreateAccountRequest extends AccountFieldsByGroupType {
  ownerId: string
  groupId: string
  name: string
  icon: string
  color: string
}

type CreateAccountError = ResourceNotFoundError | IncompatibleAccountGroupTypeError | CreditCardTermsRequiredError | AccountNameAlreadyInUseError

export type CreateAccountResponse = Either<CreateAccountError, { account: Account }>

export class CreateAccountUseCase implements UseCase<CreateAccountRequest, CreateAccountResponse> {
  constructor(
    private readonly accountsRepository: AccountsRepository,
    private readonly accountGroupsRepository: AccountGroupsRepository,
  ) {}

  async execute({ ownerId, groupId, name, icon, color, initialBalance, limit, closingDay, dueDay }: CreateAccountRequest): Promise<CreateAccountResponse> {
    const accountGroup = await this.accountGroupsRepository.findById(groupId)

    if (!accountGroup || !accountGroup.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Grupo de contas não encontrado'))
    }

    const incompatibleFieldError = findFieldIncompatibleWithGroupType(accountGroup.type, { initialBalance, limit, closingDay, dueDay })

    if (incompatibleFieldError) {
      return left(incompatibleFieldError)
    }

    let creditCardTerms: CreditCardTerms | null = null

    if (accountGroup.type === AccountGroupType.CreditCard) {
      if (limit === undefined || closingDay === undefined || dueDay === undefined) {
        return left(new CreditCardTermsRequiredError())
      }

      creditCardTerms = CreditCardTerms.create({ limit, closingDay, dueDay })
    }

    const account = Account.create({
      ownerId: new UniqueEntityID(ownerId),
      groupId: accountGroup.id,
      name,
      icon,
      color,
      initialBalance: creditCardTerms ? null : (initialBalance ?? Money.zero()),
      creditCardTerms,
    })

    const accountWithSameName = await this.accountsRepository.findByOwnerIdAndName(ownerId, name)

    if (accountWithSameName) {
      return left(new AccountNameAlreadyInUseError())
    }

    await this.accountsRepository.create(account)

    return right({ account })
  }
}
