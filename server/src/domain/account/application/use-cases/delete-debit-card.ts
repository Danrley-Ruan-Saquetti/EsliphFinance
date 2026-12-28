import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UseCase } from '@core/use-case'
import { DebitCardsRepository } from '@domain/account/application/repositories/debit-cards-repository'
import { DebitCardHasTransactionsError } from '@domain/account/application/use-cases/errors/debit-card-has-transactions-error'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'

export interface DeleteDebitCardRequest {
  debitCardId: string
  ownerId: string
}

export type DeleteDebitCardResponse = Either<ResourceNotFoundError | DebitCardHasTransactionsError, null>

export class DeleteDebitCardUseCase implements UseCase<DeleteDebitCardRequest, DeleteDebitCardResponse> {
  constructor(
    private readonly debitCardsRepository: DebitCardsRepository,
    private readonly transactionsRepository: TransactionsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
  ) {}

  async execute({ debitCardId, ownerId }: DeleteDebitCardRequest): Promise<DeleteDebitCardResponse> {
    const debitCard = await this.debitCardsRepository.findById(debitCardId)

    if (!debitCard || !debitCard.isOwnedBy(ownerId)) {
      return left(new ResourceNotFoundError('Cartão de débito não encontrado'))
    }

    const hasTransactions =
      (await this.transactionsRepository.existsByDebitCardId(debitCardId)) || (await this.recurrencesRepository.existsByDebitCardId(debitCardId))

    if (hasTransactions) {
      return left(new DebitCardHasTransactionsError('O cartão de débito não pode ser excluído porque possui transações vinculadas; ele pode ser arquivado'))
    }

    await this.debitCardsRepository.delete(debitCard)

    return right(null)
  }
}
