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
  template: OccurrenceTemplate
}

export interface OccurrencesInterval {
  from?: LocalDate
  to: LocalDate
}

export interface RecurrenceProps {
  ownerId: UniqueEntityID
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

  static create(props: Optional<RecurrenceProps, 'series' | 'createdAt'>, id?: UniqueEntityID): Recurrence {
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

    return new Recurrence({ ...props, series, createdAt: props.createdAt ?? new Date() }, id)
  }

  private static isValidInstallmentCount(count: number): boolean {
    return Number.isInteger(count) && count >= Recurrence.MIN_INSTALLMENTS
  }

  get ownerId(): UniqueEntityID {
    return this.props.ownerId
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

  listOccurrences(interval: OccurrencesInterval): Transaction[] {
    const { series } = this.props

    return series === null ? [] : this.occurrenceDates(series, interval).map(date => this.occurrenceAt(series, date))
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

  hasUnsavedOccurrences(): boolean {
    const { series } = this.props

    return series !== null && (series.endDate === null || this.countOccurrences(series, { to: series.endDate }) > 0)
  }

  endOn(date: LocalDate): void {
    const { series } = this.props

    if (series !== null && this.isActiveOn(date)) {
      this.props = { ...this.props, series: { ...series, endDate: date } }
    }
  }

  removeTag(tagId: UniqueEntityID): void {
    const { series } = this.props

    if (series === null) {
      return
    }

    const tagIds = series.template.tagIds.filter(id => !id.equals(tagId))

    this.props = { ...this.props, series: { ...series, template: { ...series.template, tagIds } } }
  }

  private occurrenceDates({ startDate, frequency, endDate }: RecurrenceSeries, { from = startDate, to }: OccurrencesInterval): LocalDate[] {
    return listOccurrenceDates({ startDate, frequency, endDate, from, to }).filter(date => date.isAfter(startDate))
  }

  private countOccurrences({ startDate, frequency, endDate }: RecurrenceSeries, { from = startDate, to }: OccurrencesInterval): number {
    const endedBeforeStart = endDate?.isBefore(startDate) === true

    if (endedBeforeStart) {
      return 0
    }

    const isStartInInterval = !startDate.isBefore(from) && !startDate.isAfter(to)
    const markedDates = isStartInInterval && isOccurrenceDate(startDate, frequency) ? 1 : 0

    return countOccurrenceDates({ startDate, frequency, endDate, from, to }) - markedDates
  }

  private occurrenceAt({ template }: RecurrenceSeries, date: LocalDate): Transaction {
    return Transaction.create({
      ...template,
      ownerId: this.props.ownerId,
      date,
      status: TransactionStatus.Planned,
      origin: TransactionOrigin.Manual,
      recurrenceId: this.id,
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
