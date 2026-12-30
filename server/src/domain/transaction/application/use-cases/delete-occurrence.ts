import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { SeriesRemover } from '@domain/transaction/application/services/series-remover'
import { lockRecurrenceSeries, LockRecurrenceSeriesRepositories } from '@domain/transaction/application/use-cases/lock-recurrence-series'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'

export interface DeleteOccurrenceRequest {
  recurrenceId: string
  occurrenceDate: LocalDate
  ownerId: string
  scope?: RecurrenceEditScope
}

export type DeleteOccurrenceResponse = Either<ResourceNotFoundError, null>

export class DeleteOccurrenceUseCase implements UseCase<DeleteOccurrenceRequest, DeleteOccurrenceResponse> {
  constructor(
    private readonly repositories: LockRecurrenceSeriesRepositories,
    private readonly seriesRemover: SeriesRemover,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ recurrenceId, occurrenceDate, ownerId, scope = RecurrenceEditScope.OnlyThis }: DeleteOccurrenceRequest): Promise<DeleteOccurrenceResponse> {
    return this.unitOfWork.run(() =>
      scope === RecurrenceEditScope.OnlyThis
        ? this.deleteAlone(recurrenceId, occurrenceDate, ownerId)
        : this.seriesRemover.remove({ recurrenceId, ownerId, target: { occurrenceDate }, scope }),
    )
  }

  private async deleteAlone(recurrenceId: string, occurrenceDate: LocalDate, ownerId: string): Promise<DeleteOccurrenceResponse> {
    const segments = await lockRecurrenceSeries(this.repositories, { recurrenceId, ownerId, newAccountIds: [] })
    const segment = segments.find(candidate => candidate.findOccurrence(occurrenceDate) !== null)

    if (!segment) {
      return left(new ResourceNotFoundError('Ocorrência não encontrada'))
    }

    segment.skipOccurrence(occurrenceDate)

    await this.repositories.recurrencesRepository.save(segment)

    return right(null)
  }
}
