import { Either, right } from '@core/either'
import { UseCase } from '@core/use-case'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export interface ListDebitCardsRequest {
  ownerId: string
  selectable?: boolean
}

export type ListDebitCardsResponse = Either<never, { debitCards: DebitCard[] }>

export class ListDebitCardsUseCase implements UseCase<ListDebitCardsRequest, ListDebitCardsResponse> {
  constructor(private readonly debitCardsRepository: DebitCardsRepository) {}

  async execute({ ownerId, selectable = false }: ListDebitCardsRequest): Promise<ListDebitCardsResponse> {
    const debitCards = await this.debitCardsRepository.findManyByOwnerId(ownerId)

    return right({ debitCards: selectable ? debitCards.filter(debitCard => !debitCard.isArchived()) : debitCards })
  }
}
