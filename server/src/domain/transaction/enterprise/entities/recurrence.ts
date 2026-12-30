import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RecurrenceFrequency } from '@domain/transaction/enterprise/entities/recurrence-frequency'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { Transaction, TransactionProps } from '@domain/transaction/enterprise/entities/transaction'
import { TransactionOrigin } from '@domain/transaction/enterprise/entities/transaction-origin'
import { TransactionStatus } from '@domain/transaction/enterprise/entities/transaction-status'
import { countOccurrenceDates, isOccurrenceDate, listOccurrenceDates } from '@domain/transaction/enterprise/services/list-occurrence-dates'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'

export type OccurrenceTemplate = Pick<
  TransactionProps,
  'accountId' | 'destinationAccountId' | 'categoryId' | 'debitCardId' | 'type' | 'amount' | 'description' | 'tagIds'
>

export interface RecurrenceSeries {
  startDate: LocalDate
  frequency: RecurrenceFrequency
  endDate: LocalDate | null
  effectiveFrom: LocalDate | null
  savedDates: LocalDate[]
  template: OccurrenceTemplate
}

export interface OccurrencesInterval {
  from?: LocalDate
  to: LocalDate
}

export interface RecurrenceProps {
  ownerId: UniqueEntityID
  originId: UniqueEntityID | null
  type: RecurrenceType
  installmentCount: number | null
  series: RecurrenceSeries | null
  createdAt: Date
}

export interface PlannedInstallment {
  installment: Installment
  amount: Money
  date: LocalDate
}

export class Recurrence extends Entity<RecurrenceProps> {
  static readonly MIN_INSTALLMENTS = 2

  static create(props: Optional<RecurrenceProps, 'originId' | 'series' | 'createdAt'>, id?: UniqueEntityID): Recurrence {
    const series = props.series ?? null

    if ((props.installmentCount === null) === (props.type === RecurrenceType.Installments)) {
      throw new InvariantError('Somente a repetição do tipo "Parcelas" deve ter a quantidade de parcelas')
    }
    if (props.installmentCount !== null && !Recurrence.isValidInstallmentCount(props.installmentCount)) {
      throw new InvariantError(`A quantidade de parcelas deve ser um número inteiro de no mínimo ${Recurrence.MIN_INSTALLMENTS}`)
    }

    if ((series === null) === (props.type === RecurrenceType.Standard)) {
      throw new InvariantError('Somente a repetição do tipo "Padrão" deve ter a frequência e os dados das ocorrências')
    }

    return new Recurrence({ ...props, originId: props.originId ?? null, series, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static isValidInstallmentCount(count: number): boolean {
    return Number.isInteger(count) && count >= Recurrence.MIN_INSTALLMENTS
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
  }

  get originId(): UniqueEntityID {
    return this.props.originId ?? this.id
  }

  get type(): RecurrenceType {
    return this.props.type
  }

  get installmentCount(): number | null {
    return this.props.installmentCount
  }

  get series(): RecurrenceSeries | null {
    return this.props.series
  }

  get createdAt(): Date {
    return this.props.createdAt
  }

  isOwnedBy(userId: string): boolean {
    return this.props.ownerId.toString() === userId
  }

  accountIds(): string[] {
    const { series } = this.props

    if (series === null) {
      return []
    }

    return [series.template.accountId, series.template.destinationAccountId].filter(id => id !== null).map(id => id.toString())
  }

  listOccurrences(interval: OccurrencesInterval): Transaction[] {
    const { series } = this.props

    return series === null ? [] : this.occurrenceDates(series, interval).map(date => this.occurrenceAt(series, date))
  }

  findOccurrence(date: LocalDate): Transaction | null {
    return this.listOccurrences({ from: date, to: date })[0] ?? null
  }

  modelOccurrence(): Transaction | null {
    const { series } = this.props

    return series === null ? null : this.occurrenceAt(series, firstDateOf(series))
  }

  reaches(date: LocalDate): boolean {
    const { series } = this.props

    return series !== null && (!firstDateOf(series).isBefore(date) || this.spans(date))
  }

  spans(date: LocalDate): boolean {
    const { series } = this.props

    return series !== null && firstDateOf(series).isBefore(date) && (series.endDate === null || !series.endDate.isBefore(date))
  }

  sumOccurrencesFor(accountId: UniqueEntityID, interval: OccurrencesInterval): Money {
    const { series } = this.props

    if (series === null) {
      return Money.zero()
    }

    return this.occurrenceAt(series, series.startDate).signedAmountFor(accountId).multiply(this.countOccurrences(series, interval))
  }

  isActiveOn(date: LocalDate): boolean {
    const { series } = this.props

    return series !== null && (series.endDate === null || series.endDate.isAfter(date))
  }

  hasOccurrences(interval: OccurrencesInterval): boolean {
    const { series } = this.props

    return series !== null && this.countOccurrences(series, interval) > 0
  }

  hasUnsavedOccurrences(from?: LocalDate): boolean {
    const { series } = this.props

    return series !== null && (series.endDate === null || this.countOccurrences(series, { from, to: series.endDate }) > 0)
  }

  endOn(date: LocalDate): void {
    const { series } = this.props

    if (series !== null && this.isActiveOn(date)) {
      this.props = { ...this.props, series: { ...series, endDate: date } }
    }
  }

  markAsSaved({ occurrenceDate }: Transaction): void {
    if (occurrenceDate === null) {
      throw new InvariantError('Somente a ocorrência ainda não gravada da repetição pode ser gravada')
    }

    this.skipOccurrence(occurrenceDate)
  }

  skipOccurrence(date: LocalDate): void {
    const { series } = this.props

    if (series === null || this.findOccurrence(date) === null) {
      throw new InvariantError('Somente a ocorrência ainda não gravada da repetição pode deixar de ser calculada')
    }

    this.props = { ...this.props, series: { ...series, savedDates: [...series.savedDates, date] } }
  }

  endBefore(date: LocalDate): void {
    const { series } = this.props

    if (series === null || !this.spans(date)) {
      throw new InvariantError('A repetição só pode terminar antes de uma data depois do seu início e até a sua data final')
    }

    const lastOccurrenceDate = this.occurrenceDates(series, { to: date.addDays(-1) }).at(-1)
    const savedDates = series.savedDates.filter(savedDate => savedDate.isBefore(date))

    this.props = { ...this.props, series: { ...series, endDate: lastOccurrenceDate ?? series.startDate, savedDates } }
  }

  splitAt(date: LocalDate): Recurrence {
    const { series } = this.props

    if (series === null || !this.spans(date)) {
      throw new InvariantError('A repetição só pode ser dividida em uma data depois do seu início e até a sua data final')
    }

    this.endBefore(date)

    return new Recurrence({
      ...this.props,
      originId: this.originId,
      series: { ...series, effectiveFrom: date, savedDates: series.savedDates.filter(savedDate => !savedDate.isBefore(date)) },
    })
  }

  replaceTemplate({ accountId, destinationAccountId, categoryId, debitCardId, type, amount, description, tagIds }: Transaction): void {
    const { series } = this.props

    if (series === null) {
      throw new InvariantError('Somente a repetição do tipo "Padrão" tem os dados das ocorrências')
    }

    const template = { accountId, destinationAccountId, categoryId, debitCardId, type, amount, description, tagIds }

    this.props = { ...this.props, series: { ...series, template } }
  }

  removeTag(tagId: UniqueEntityID): void {
    const { series } = this.props

    if (series === null) {
      return
    }

    const tagIds = series.template.tagIds.filter(id => !id.equals(tagId))

    this.props = { ...this.props, series: { ...series, template: { ...series.template, tagIds } } }
  }

  private occurrenceDates(series: RecurrenceSeries, interval: OccurrencesInterval): LocalDate[] {
    const { startDate, frequency, endDate, savedDates } = series
    const from = intervalStartOf(series, interval)
    const savedDays = new Set(savedDates.map(date => date.toString()))

    return listOccurrenceDates({ startDate, frequency, endDate, from, to: interval.to }).filter(
      date => date.isAfter(startDate) && !savedDays.has(date.toString()),
    )
  }

  private countOccurrences(series: RecurrenceSeries, interval: OccurrencesInterval): number {
    const { startDate, frequency, endDate, savedDates } = series
    const { to } = interval
    const from = intervalStartOf(series, interval)
    const lastDate = endDate?.isBefore(to) ? endDate : to
    const endedBeforeStart = endDate?.isBefore(startDate) === true

    if (endedBeforeStart) {
      return 0
    }

    const isStartInInterval = !startDate.isBefore(from) && !startDate.isAfter(to)
    const markedDates = isStartInInterval && isOccurrenceDate(startDate, frequency) ? 1 : 0
    const savedCount = savedDates.filter(date => !date.isBefore(from) && !date.isAfter(lastDate)).length

    return countOccurrenceDates({ startDate, frequency, endDate, from, to }) - markedDates - savedCount
  }

  private occurrenceAt({ template }: RecurrenceSeries, date: LocalDate): Transaction {
    return Transaction.create({
      ...template,
      ownerId: this.props.ownerId,
      date,
      status: TransactionStatus.Planned,
      origin: TransactionOrigin.Manual,
      recurrenceId: this.id,
      occurrenceDate: date,
      createdAt: this.props.createdAt,
    })
  }

  planInstallments(amount: Money, firstDate: LocalDate): PlannedInstallment[] {
    const total = this.props.installmentCount

    if (total === null) {
      throw new InvariantError('Somente a repetição do tipo "Parcelas" pode ser dividida em parcelas')
    }
    if (amount.amountInCents < total) {
      throw new InvariantError('O valor da transação deve ser suficiente para que cada parcela seja maior que zero')
    }

    return amount.allocate(total).map((share, index) => ({
      installment: Installment.create({ recurrenceId: this.id.toString(), number: index + 1, total }),
      amount: share,
      date: firstDate.addMonths(index),
    }))
  }
}

function firstDateOf({ startDate, effectiveFrom }: RecurrenceSeries): LocalDate {
  return effectiveFrom ?? startDate
}

function intervalStartOf(series: RecurrenceSeries, { from }: OccurrencesInterval): LocalDate {
  const firstDate = firstDateOf(series)

  return from === undefined || from.isBefore(firstDate) ? firstDate : from
}
