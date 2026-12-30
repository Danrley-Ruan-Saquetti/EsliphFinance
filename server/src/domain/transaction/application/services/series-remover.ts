import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { RefundsRepository } from '@domain/transaction/application/repositories/refunds-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { findSeriesTarget, SeriesTarget } from '@domain/transaction/application/services/find-series-target'
import { lockRecurrenceSeries } from '@domain/transaction/application/use-cases/lock-recurrence-series'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export interface RemoveSeriesRequest {
  recurrenceId: string
  ownerId: string
  target: SeriesTarget
  scope: RecurrenceEditScope.ThisAndFuture | RecurrenceEditScope.All
}

export class SeriesRemover {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly refundsRepository: RefundsRepository,
    private readonly accountsRepository: AccountsRepository,
  ) {}

  async remove({ recurrenceId, ownerId, target, scope }: RemoveSeriesRequest): Promise<Either<ResourceNotFoundError, null>> {
    const repositories = { recurrencesRepository: this.recurrencesRepository, accountsRepository: this.accountsRepository }
    const segments = await lockRecurrenceSeries(repositories, { recurrenceId, ownerId, newAccountIds: [] })
    const saved = await this.transactionsRepository.findManyByRecurrenceIdsForUpdate(segments.map(({ id }) => id.toString()))
    const start = findSeriesTarget(target, segments, saved)

    if (!start) {
      return left(new ResourceNotFoundError('Ocorrência não encontrada'))
    }

    const isRemoved = (transaction: Transaction) => scope === RecurrenceEditScope.All || transaction.isInSeriesFrom(start)
    const removed = saved.filter(isRemoved)
    const kept = saved.filter(transaction => !isRemoved(transaction))
    const firstRemovedDate = scope === RecurrenceEditScope.All ? null : start.occurrenceDate

    for (const transaction of removed) {
      await this.refundsRepository.deleteManyByTransactionId(transaction.id.toString())
      await this.transactionsRepository.delete(transaction)
    }

    for (const segment of segments) {
      const isReached = firstRemovedDate === null || segment.reaches(firstRemovedDate)
      const hasKeptTransactions = kept.some(transaction => transaction.recurrenceId?.equals(segment.id))

      if (firstRemovedDate !== null && segment.spans(firstRemovedDate)) {
        segment.endBefore(firstRemovedDate)

        await this.recurrencesRepository.save(segment)
      } else if (isReached && !hasKeptTransactions) {
        await this.recurrencesRepository.delete(segment)
      }
    }

    return right(null)
  }
}
