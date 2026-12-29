import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { UnitOfWork } from '@core/unit-of-work'
import { UseCase } from '@core/use-case'
import { LocalDate } from '@core/value-objects/local-date'
import { SeriesEditor, SeriesEditorError } from '@domain/transaction/application/services/series-editor'
import { TransactionChanges, TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { TransactionListEntry } from '@domain/transaction/application/use-cases/find-transaction-entries'
import { lockRecurrenceSeries } from '@domain/transaction/application/use-cases/lock-recurrence-series'
import { saveOccurrence, SaveOccurrenceRepositories } from '@domain/transaction/application/use-cases/save-occurrence'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'

export interface EditOccurrenceRequest extends TransactionChanges {
  recurrenceId: string
  occurrenceDate: LocalDate
  ownerId: string
  scope?: RecurrenceEditScope
}

export type EditOccurrenceResponse = Either<SeriesEditorError, TransactionListEntry>

export class EditOccurrenceUseCase implements UseCase<EditOccurrenceRequest, EditOccurrenceResponse> {
  constructor(
    private readonly repositories: SaveOccurrenceRepositories,
    private readonly transactionEditor: TransactionEditor,
    private readonly seriesEditor: SeriesEditor,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  execute({ recurrenceId, occurrenceDate, ownerId, scope = RecurrenceEditScope.OnlyThis, ...changes }: EditOccurrenceRequest): Promise<EditOccurrenceResponse> {
    return this.unitOfWork.run(() =>
      scope === RecurrenceEditScope.OnlyThis
        ? this.editAlone(recurrenceId, occurrenceDate, ownerId, changes)
        : this.seriesEditor.edit({ recurrenceId, ownerId, target: { occurrenceDate }, scope, changes }),
    )
  }

  private async editAlone(recurrenceId: string, occurrenceDate: LocalDate, ownerId: string, changes: TransactionChanges): Promise<EditOccurrenceResponse> {
    const newAccountIds = [changes.accountId, changes.destinationAccountId].filter(id => id !== undefined)
    const segments = await lockRecurrenceSeries(this.repositories, { recurrenceId, ownerId, newAccountIds })
    const segment = segments.find(candidate => candidate.findOccurrence(occurrenceDate) !== null)
    const occurrence = segment?.findOccurrence(occurrenceDate)

    if (!segment || !occurrence) {
      return left(new ResourceNotFoundError('Ocorrência não encontrada'))
    }

    const error = await this.transactionEditor.validate(occurrence, changes)

    if (error) {
      return left(error)
    }

    this.transactionEditor.apply(occurrence, changes)
    occurrence.markAsException()

    await saveOccurrence(this.repositories, segment, occurrence)

    return right({ transaction: occurrence, isCalculatedOccurrence: false })
  }
}
