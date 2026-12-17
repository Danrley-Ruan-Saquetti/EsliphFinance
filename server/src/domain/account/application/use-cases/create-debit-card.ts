import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCardNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/debit-card-name-already-in-use-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { findLinkableAccount } from '@domain/account/application/use-cases/find-linkable-account'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export interface CreateDebitCardRequest {
  ownerId: string
  accountId: string
  name: string
}

type CreateDebitCardError = ResourceNotFoundError | IncompatibleAccountGroupTypeError | DebitCardNameAlreadyInUseError

export type CreateDebitCardResponse = Either<CreateDebitCardError, { debitCard: DebitCard }>

export class CreateDebitCardUseCase implements UseCase<CreateDebitCardRequest, CreateDebitCardResponse> {
  constructor(
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly accountsRepository: AccountsRepository,
  ) {}

  async execute({ ownerId, accountId, name }: CreateDebitCardRequest): Promise<CreateDebitCardResponse> {
    const accountResult = await findLinkableAccount(this.accountsRepository, accountId, ownerId)

    if (accountResult.isLeft()) {
      return left(accountResult.value)
    }

    const debitCard = DebitCard.create({ ownerId: new UniqueEntityID(ownerId), accountId: accountResult.value.id, name })

    const debitCardWithSameName = await this.debitCardsRepository.findByOwnerIdAndName(ownerId, name)

    if (debitCardWithSameName) {
      return left(new DebitCardNameAlreadyInUseError())
    }

    await this.debitCardsRepository.create(debitCard)

    return right({ debitCard })
  }
}
