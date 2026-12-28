import { InvariantError } from '@core/errors/invariant-error'
import { ValueObject } from '@core/value-objects/value-object'

export interface InstallmentProps {
  recurrenceId: string
  number: number
  total: number
}

export class Installment extends ValueObject<InstallmentProps> {
  static create({ recurrenceId, number, total }: InstallmentProps): Installment {
    const isWithinTotal = Number.isInteger(number) && number >= 1 && number <= total

    if (!isWithinTotal) {
      throw new InvariantError('O número da parcela deve estar entre 1 e o total de parcelas')
    }

    return new Installment({ recurrenceId, number, total })
  }

  get recurrenceId(): string {
    return this.props.recurrenceId
  }

  get number(): number {
    return this.props.number
  }

  get total(): number {
    return this.props.total
  }
}
