import { InvariantError } from '@core/errors/invariant-error'
import { Money } from '@core/value-objects/money'
import { ValueObject } from '@core/value-objects/value-object'

export interface CreditCardTermsProps {
  limit: Money
  closingDay: number
  dueDay: number
}

export class CreditCardTerms extends ValueObject<CreditCardTermsProps> {
  static readonly FIRST_DAY_OF_MONTH = 1
  static readonly LAST_DAY_OF_MONTH = 31

  static create(props: CreditCardTermsProps): CreditCardTerms {
    if (props.limit.amountInCents <= 0) {
      throw new InvariantError('O limite do cartão deve ser maior que zero')
    }

    CreditCardTerms.assertValidDay(props.closingDay, 'O dia de fechamento deve estar entre 1 e 31')
    CreditCardTerms.assertValidDay(props.dueDay, 'O dia de vencimento deve estar entre 1 e 31')

    return new CreditCardTerms(props)
  }

  static isValidDay(day: number): boolean {
    return Number.isInteger(day) && day >= CreditCardTerms.FIRST_DAY_OF_MONTH && day <= CreditCardTerms.LAST_DAY_OF_MONTH
  }

  private static assertValidDay(day: number, message: string): void {
    if (!CreditCardTerms.isValidDay(day)) {
      throw new InvariantError(message)
    }
  }

  get limit(): Money {
    return this.props.limit
  }

  get closingDay(): number {
    return this.props.closingDay
  }

  get dueDay(): number {
    return this.props.dueDay
  }
}
