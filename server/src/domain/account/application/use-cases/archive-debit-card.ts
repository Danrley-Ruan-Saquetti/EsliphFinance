import { Clock } from '@core/clock'
import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCard } from '@domain/account/enterprise/entities/debit-card'

export interface ArchiveDebitCardRequest {
  debitCardId: string
  ownerId: string
}

export type ArchiveDebitCardResponse = Either<ResourceNotFoundError, { debitCard: DebitCard }>

export class ArchiveDebitCardUseCase implements UseCase<ArchiveDebitCardRequest, ArchiveDebitCardResponse> {
  constructor(
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly clock: Clock,
  ) {}

  async execute({ debitCardId, ownerId }: ArchiveDebitCardRequest): Promise<ArchiveDebitCardResponse> {
    const debitCard = await this.debitCardsRepository.findById(debitCardId)

    if (!debitCard || !debitCard.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Cartão de débito não encontrado'))
    }

    debitCard.archive(this.clock.now())

    await this.debitCardsRepository.save(debitCard)

    return right({ debitCard })
  }
}
