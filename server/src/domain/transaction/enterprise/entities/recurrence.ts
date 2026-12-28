import { Entity } from '@core/entities/entity'
import { UniqueEntityID } from '@core/entities/unique-entity-id'
import { InvariantError } from '@core/errors/invariant-error'
import { Optional } from '@core/types/optional'
import { LocalDate } from '@core/value-objects/local-date'
import { Money } from '@core/value-objects/money'
import { RecurrenceType } from '@domain/transaction/enterprise/entities/recurrence-type'
import { Installment } from '@domain/transaction/enterprise/value-objects/installment'

export interface RecurrenceProps {
  ownerId: UniqueEntityID
  type: RecurrenceType
  installmentCount: number | null
  createdAt: Date
}

export interface PlannedInstallment {
  installment: Installment
  amount: Money
  date: LocalDate
}

export class Recurrence extends Entity<RecurrenceProps> {
  static readonly MIN_INSTALLMENTS = 2

  static create(props: Optional<RecurrenceProps, 'createdAt'>, id?: UniqueEntityID): Recurrence {
    if ((props.installmentCount === null) === (props.type === RecurrenceType.Installments)) {
      throw new InvariantError('Somente a repetição do tipo "Parcelas" deve ter a quantidade de parcelas')
    }
    if (props.installmentCount !== null && !Recurrence.isValidInstallmentCount(props.installmentCount)) {
      throw new InvariantError(`A quantidade de parcelas deve ser um número inteiro de no mínimo ${Recurrence.MIN_INSTALLMENTS}`)
    }

    return new Recurrence({ ...props, createdAt: props.createdAt ?? new Date() }, id)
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

  get createdAt(): Date {
    return this.props.createdAt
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
