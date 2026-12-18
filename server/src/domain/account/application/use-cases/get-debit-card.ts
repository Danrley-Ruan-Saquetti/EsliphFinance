import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export interface GetDebitCardRequest {
  debitCardId: string
  ownerId: string
}

export type GetDebitCardResponse = Either<ResourceNotFoundError, { debitCard: DebitCard }>

export class GetDebitCardUseCase implements UseCase<GetDebitCardRequest, GetDebitCardResponse> {
  constructor(private readonly debitCardsRepository: DebitCardsRepository) {}

  async execute({ debitCardId, ownerId }: GetDebitCardRequest): Promise<GetDebitCardResponse> {
    const debitCard = await this.debitCardsRepository.findById(debitCardId)

    if (!debitCard || !debitCard.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Cartão de débito não encontrado'))
    }

    return right({ debitCard })
  }
}
