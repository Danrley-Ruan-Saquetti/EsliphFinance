import { Either, left, right } from '@core/either'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCardHasTransactionsError } from '@domain/account/application/use-cases/errors/debit-card-has-transactions-error'
import { DebitCardNameAlreadyInUseError } from '@domain/account/application/use-cases/errors/debit-card-name-already-in-use-error'
import { IncompatibleAccountGroupTypeError } from '@domain/account/application/use-cases/errors/incompatible-account-group-type-error'
import { findLinkableAccount } from '@domain/account/application/use-cases/find-linkable-account'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'

export interface UpdateDebitCardRequest {
  debitCardId: string
  ownerId: string
  accountId?: string
  name?: string
}

type UpdateDebitCardError = ResourceNotFoundError | IncompatibleAccountGroupTypeError | DebitCardNameAlreadyInUseError | DebitCardHasTransactionsError

export type UpdateDebitCardResponse = Either<UpdateDebitCardError, { debitCard: DebitCard }>

export class UpdateDebitCardUseCase implements UseCase<UpdateDebitCardRequest, UpdateDebitCardResponse> {
  constructor(
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute({ debitCardId, ownerId, accountId, name }: UpdateDebitCardRequest): Promise<UpdateDebitCardResponse> {
    const debitCard = await this.debitCardsRepository.findById(debitCardId)

    if (!debitCard || !debitCard.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Cartão de débito não encontrado'))
    }

    const targetAccountResult = await this.resolveTargetAccountId(debitCard, accountId)

    if (targetAccountResult.isLeft()) {
      return left(targetAccountResult.value)
    }

    if (name !== undefined) {
      const debitCardWithSameName = await this.debitCardsRepository.findByOwnerIdAndName(ownerId, name)

      if (debitCardWithSameName && !debitCardWithSameName.equals(debitCard)) {
        return left(new DebitCardNameAlreadyInUseError())
      }
    }

    debitCard.rename(name ?? debitCard.name)
    debitCard.linkTo(targetAccountResult.value)

    await this.debitCardsRepository.save(debitCard)

    return right({ debitCard })
  }

  private async resolveTargetAccountId(
    debitCard: DebitCard,
    accountId: string | undefined,
  ): Promise<Either<ResourceNotFoundError | IncompatibleAccountGroupTypeError | DebitCardHasTransactionsError, UniqueEntityID>> {
    if (accountId === undefined || accountId === debitCard.accountId.toString()) {
      return right(debitCard.accountId)
    }

    const accountResult = await findLinkableAccount(this.accountsRepository, accountId, debitCard.ownerId.toString())

    if (accountResult.isLeft()) {
      return left(accountResult.value)
    }

    const debitCardId = debitCard.id.toString()

    const hasTransactions =
      (await this.transactionsRepository.existsByDebitCardId(debitCardId)) || (await this.recurrencesRepository.existsByDebitCardId(debitCardId))

    if (hasTransactions) {
      return left(new DebitCardHasTransactionsError('A conta vinculada do cartão de débito não pode ser alterada porque ele possui transações vinculadas'))
    }

    return right(accountResult.value.id)
  }
}
