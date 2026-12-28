import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export interface UnarchiveDebitCardRequest {
  debitCardId: string
  ownerId: string
}

export type UnarchiveDebitCardResponse = Either<ResourceNotFoundError, { debitCard: DebitCard }>

export class UnarchiveDebitCardUseCase implements UseCase<UnarchiveDebitCardRequest, UnarchiveDebitCardResponse> {
  constructor(private readonly debitCardsRepository: DebitCardsRepository) {}

  async execute({ debitCardId, ownerId }: UnarchiveDebitCardRequest): Promise<UnarchiveDebitCardResponse> {
    const debitCard = await this.debitCardsRepository.findById(debitCardId)

    if (!debitCard || !debitCard.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Cartão de débito não encontrado'))
    }

    debitCard.unarchive()

    await this.debitCardsRepository.save(debitCard)

    return right({ debitCard })
  }
}
