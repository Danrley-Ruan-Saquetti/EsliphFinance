import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { LocalDate } from '@core/value-objects/local-date'
import { RecurrencesRepository, StandardRecurrencesFilter } from '@domain/transaction/application/repositories/recurrences-repository'
import { OccurrenceTemplate, Recurrence } from '@domain/transaction/enterprise/entities/recurrence'

export class InMemoryRecurrencesRepository extends RecurrencesRepository {
  readonly items: Recurrence[] = []

  create(recurrence: Recurrence): Promise<void> {
    this.items.push(recurrence)

    return Promise.resolve()
  }

  save(recurrence: Recurrence): Promise<void> {
    const index = this.items.findIndex(item => item.equals(recurrence))

    this.items[index] = recurrence

    return Promise.resolve()
  }

  delete(recurrence: Recurrence): Promise<void> {
    const index = this.items.findIndex(item => item.equals(recurrence))

    this.items.splice(index, 1)

    return Promise.resolve()
  }

  findById(id: string): Promise<Recurrence | null> {
    return Promise.resolve(this.items.find(recurrence => recurrence.id.toString() === id) ?? null)
  }

  findManyByOriginId(originId: string): Promise<Recurrence[]> {
    return Promise.resolve(this.items.filter(recurrence => recurrence.originId.toString() === originId))
  }

  findManyByOriginIdForUpdate(originId: string): Promise<Recurrence[]> {
    return this.findManyByOriginId(originId)
  }

  findManyStandard({ ownerId, from, to, accountId }: StandardRecurrencesFilter): Promise<Recurrence[]> {
    const matches = this.items.filter(recurrence => {
      const { series } = recurrence

      if (series === null || !recurrence.isOwnedBy(ownerId)) {
        return false
      }

      const startsAfterInterval = series.startDate.isAfter(to)
      const endsBeforeInterval = from !== undefined && series.endDate?.isBefore(from) === true
      const isOutsideInterval = startsAfterInterval || endsBeforeInterval

      return !isOutsideInterval && (accountId === undefined || involvesAccount(series.template, accountId))
    })

    return Promise.resolve(matches)
  }

  findManyStandardByAccountId(accountId: string): Promise<Recurrence[]> {
    return Promise.resolve(this.items.filter(({ series }) => series !== null && involvesAccount(series.template, accountId)))
  }

  findManyStandardByCategoryId(categoryId: string): Promise<Recurrence[]> {
    return Promise.resolve(this.items.filter(({ series }) => series?.template.categoryId?.toString() === categoryId))
  }

  existsByDebitCardId(debitCardId: string): Promise<boolean> {
    return Promise.resolve(this.items.some(({ series }) => series?.template.debitCardId?.toString() === debitCardId))
  }

  async endAllStandardByAccountId(accountId: string, date: LocalDate): Promise<void> {
    const recurrences = await this.findManyStandardByAccountId(accountId)

    for (const recurrence of recurrences) {
      recurrence.endOn(date)
    }
  }

  removeTagFromAll(tagId: string): Promise<void> {
    const tagEntityId = new UniqueEntityID(tagId)

    for (const recurrence of this.items) {
      recurrence.removeTag(tagEntityId)
    }

    return Promise.resolve()
  }
}

function involvesAccount(template: OccurrenceTemplate, accountId: string): boolean {
  return template.accountId.toString() === accountId || template.destinationAccountId?.toString() === accountId
}
