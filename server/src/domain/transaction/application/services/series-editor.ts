import { Either, left, right } from '@core/either'
import { ResourceNotFoundError } from '@core/errors/resource-not-found-error'
import { LocalDate } from '@core/value-objects/local-date'
import { AccountsRepository } from '@domain/account/application/repositories/accounts-repository'
import { RecurrencesRepository } from '@domain/transaction/application/repositories/recurrences-repository'
import { TransactionsRepository } from '@domain/transaction/application/repositories/transactions-repository'
import { TransactionChanges, TransactionChangesError, TransactionEditor } from '@domain/transaction/application/services/transaction-editor'
import { SeriesDateChangeNotAllowedError } from '@domain/transaction/application/use-cases/errors/series-date-change-not-allowed-error'
import { TransactionListEntry } from '@domain/transaction/application/use-cases/find-transaction-entries'
import { lockRecurrenceSeries } from '@domain/transaction/application/use-cases/lock-recurrence-series'
import { Recurrence } from '@domain/transaction/enterprise/entities/recurrence'
import { RecurrenceEditScope } from '@domain/transaction/enterprise/entities/recurrence-edit-scope'
import { Transaction } from '@domain/transaction/enterprise/entities/transaction'

export type SeriesTarget = { transactionId: string } | { occurrenceDate: LocalDate }

export interface EditSeriesRequest {
  recurrenceId: string
  ownerId: string
  target: SeriesTarget
  scope: RecurrenceEditScope.ThisAndFuture | RecurrenceEditScope.All
  changes: TransactionChanges
}

export type SeriesEditorError = TransactionChangesError | SeriesDateChangeNotAllowedError

interface SegmentEdit {
  segment: Recurrence
  model: Transaction
}

export class SeriesEditor {
  constructor(
    private readonly transactionsRepository: TransactionsRepository,
    private readonly recurrencesRepository: RecurrencesRepository,
    private readonly accountsRepository: AccountsRepository,
    private readonly transactionEditor: TransactionEditor,
  ) {}

  async edit({ recurrenceId, ownerId, target, scope, changes }: EditSeriesRequest): Promise<Either<SeriesEditorError, TransactionListEntry>> {
    if (changes.date !== undefined) {
      return left(new SeriesDateChangeNotAllowedError())
    }

    const repositories = { recurrencesRepository: this.recurrencesRepository, accountsRepository: this.accountsRepository }
    const newAccountIds = [changes.accountId, changes.destinationAccountId].filter(id => id !== undefined)
    const segments = await lockRecurrenceSeries(repositories, { recurrenceId, ownerId, newAccountIds })
    const saved = await this.transactionsRepository.findManyByRecurrenceIdsForUpdate(segments.map(({ id }) => id.toString()))
    const start = findTarget(target, segments, saved)

    if (!start) {
      return left(new ResourceNotFoundError('Ocorrência não encontrada'))
    }

    const splitDate = scope === RecurrenceEditScope.All ? null : start.occurrenceDate
    const inScope = scope === RecurrenceEditScope.All ? saved : saved.filter(transaction => transaction.isInSeriesFrom(start))
    const transactions = inScope.filter(transaction => !transaction.isException || transaction.equals(start))
    const reachedSegments = segments.filter(segment => splitDate === null || segment.reaches(splitDate)).flatMap(toSegmentEdit)

    const segmentEdits: SegmentEdit[] = []

    for (const transaction of transactions) {
      const error = await this.transactionEditor.validate(transaction, changes)

      if (error) {
        return left(error)
      }
    }

    for (const segmentEdit of reachedSegments) {
      const error = await this.transactionEditor.validate(segmentEdit.model, changes)

      if (error && segmentEdit.segment.hasUnsavedOccurrences(splitDate ?? undefined)) {
        return left(error)
      }
      if (!error) {
        segmentEdits.push(segmentEdit)
      }
    }

    for (const { segment, model } of segmentEdits) {
      this.transactionEditor.apply(model, changes)

      await this.saveSegment(segment, model, splitDate, saved)
    }

    for (const transaction of transactions) {
      this.transactionEditor.apply(transaction, changes)

      await this.transactionEditor.attributeToInvoices(transaction, changes)
      await this.transactionsRepository.save(transaction)
    }

    return right(await this.findEdited(target, start, segments))
  }

  private async saveSegment(segment: Recurrence, model: Transaction, splitDate: LocalDate | null, saved: Transaction[]): Promise<void> {
    if (splitDate === null || !segment.spans(splitDate)) {
      segment.replaceTemplate(model)

      return this.recurrencesRepository.save(segment)
    }

    const next = segment.splitAt(splitDate)

    next.replaceTemplate(model)

    await this.recurrencesRepository.save(segment)
    await this.recurrencesRepository.create(next)

    const moved = saved.filter(({ recurrenceId, occurrenceDate }) => recurrenceId?.equals(segment.id) && occurrenceDate?.isBefore(splitDate) === false)

    for (const transaction of moved) {
      transaction.moveToRecurrence(next.id)

      await this.transactionsRepository.save(transaction)
    }
  }

  private async findEdited(target: SeriesTarget, start: Transaction, [{ originId }]: Recurrence[]): Promise<TransactionListEntry> {
    if ('transactionId' in target) {
      return { transaction: start, isCalculatedOccurrence: false }
    }

    const segments = await this.recurrencesRepository.findManyByOriginId(originId.toString())

    return { transaction: findOccurrence(segments, target.occurrenceDate) ?? start, isCalculatedOccurrence: true }
  }
}

function findTarget(target: SeriesTarget, segments: Recurrence[], saved: Transaction[]): Transaction | undefined {
  return 'transactionId' in target ? saved.find(({ id }) => id.toString() === target.transactionId) : findOccurrence(segments, target.occurrenceDate)
}

function findOccurrence(segments: Recurrence[], date: LocalDate): Transaction | undefined {
  return segments.map(segment => segment.findOccurrence(date)).find(occurrence => occurrence !== null)
}

function toSegmentEdit(segment: Recurrence): SegmentEdit[] {
  const model = segment.modelOccurrence()

  return model === null ? [] : [{ segment, model }]
}
