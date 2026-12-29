import { Money } from '@core/value-objects/money'
import { ValueObject } from '@core/value-objects/value-object'

export interface GoalProgressProps {
  balance: Money
  targetAmount: Money
}

export class GoalProgress extends ValueObject<GoalProgressProps> {
  private static readonly HUNDREDTHS_OF_PERCENT_IN_WHOLE = 10_000
  private static readonly HUNDREDTHS_IN_PERCENT = 100

  static create(props: GoalProgressProps): GoalProgress {
    return new GoalProgress(props)
  }

  get balance(): Money {
    return this.props.balance
  }

  get percentage(): number {
    const { balance, targetAmount } = this.props
    const hundredthsOfPercent = Math.floor((balance.amountInCents * GoalProgress.HUNDREDTHS_OF_PERCENT_IN_WHOLE) / targetAmount.amountInCents)

    return hundredthsOfPercent / GoalProgress.HUNDREDTHS_IN_PERCENT
  }
}
